/**
 * AUTO-COMPOSER — Mini-plan de frase compartido (SHARED_PHRASE_ARC)
 *
 * Tercera palanca del "ir a una" (tras COUNTERLINE_ANTIPHONY y SHARED_ACCENT_GRID):
 * lead y bajo se generan independientes con solo acorde+sección+energy en común —
 * nadie les reparte fronteras de frase ni un arco de tensión. El sistema phrasePlan
 * grande (phrase-plan/composer/renderer) está huérfano y NO se resucita aquí; esto
 * es un plan mínimo y determinista:
 *
 *  - FRASE = 4 compases ABSOLUTOS (clip.startBar + compás local). Al anclarse al
 *    compás absoluto, todas las voces que pasen por aquí calculan LA MISMA rejilla
 *    de frase aunque sus clips empiecen en ventanas distintas.
 *  - ARCO DE TENSIÓN por compás de frase: preparación → desarrollo → clímax →
 *    cadencia. Modula la velocity de TODAS las voces con la misma curva (lo que el
 *    escalar `energy` hace por sección, esto lo hace por frase: empujar JUNTOS al
 *    mismo clímax y soltar juntos).
 *  - RESPIRACIÓN DE CADENCIA (solo lead): en el compás de cadencia se limpian los
 *    onsets de los últimos 3 steps y la última nota superviviente se alarga hasta
 *    el hueco → la frase TERMINA (nota tenida + silencio real), no se corta a lo
 *    bruto. Ese hueco es además donde el counterline antifónico puede contestar.
 *
 * Determinista a propósito (sin random): la frase debe caer siempre en el mismo
 * sitio para que las voces coincidan, y así es verificable en headless.
 *
 *  - ARCO MACRO EMOCIONAL (dramaturgia Fase 3): además de la frase de 4 compases,
 *    la velocity sigue la curva de TENSIÓN de la canción entera (EmotionDirector.
 *    atBar, perfil macro puro con anticipación): los builds crecen de verdad, el
 *    break se ablanda, el peak empuja — el arco emocional se OYE dentro de la
 *    canción, no solo entre canciones (EmotionEngine es estático por canción).
 *    Ambas curvas se multiplican: la frase respira DENTRO del arco grande.
 *
 *        window.SHARED_PHRASE_ARC_AMOUNT (0..1, default 1, escala el arco de velocity)
 *        window.EMOTION_ARC (default ON, opt-out === false — componente macro)
 *        window.EMOTION_ARC_AMOUNT (0..1, default 1, escala la componente macro)
 *        (el gesto final —nota/acorde tenido con morendo en el último compás, cualquier
 *        voz— ya no lleva knob: ENDING_GESTURE, maduro, se inlinó el 2026-10-17)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-11-03, PLAN-DIEZ F5.2): las 1 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('shared-phrase-arc') : Math.random());

  const PHRASE_BARS = 4;
  const TENSION_BY_BAR = [0.35, 0.55, 1.0, 0.5];
  const ROLE_BY_BAR = ['start', 'mid', 'peak', 'cadence'];
  const BREATH_STEPS = 3; // steps finales del compás de cadencia que quedan en silencio

  // QUIÉN RESPIRA (2026-08-28, medido: el lead de fusión al 84-102 % de ocupación y el
  // usuario oyendo "como si llevaran tres años aprendiendo"). Hasta aquí la respiración
  // era la misma para todos, y eso es ciego a quién toca: un supersaw sostiene una nota
  // eternamente sin cansarse, pero un arco tiene que levantarse y unos pulmones tienen
  // que coger aire. Una línea escrita para synth, puesta en un violín, suena a estudiante
  // haciendo escalas precisamente porque no para nunca. Estos son los solistas que en la
  // vida real interrumpen el sonido para poder seguir tocando.
  const SOLISTAS_QUE_RESPIRAN = /(violin|viola|cello|contrabass|fiddle|strings|sax|trumpet|trombone|horn|tuba|brass|flute|flauta|clarinet|oboe|bassoon|ney|panflute|whistle|recorder|accordion|harmonica|bagpipe|gaita|duduk|shakuhachi)/;

  // La gaita NO respira aunque sople: su odre mantiene la presión mientras el gaitero
  // coge aire — es el ejemplo clásico de por qué esto va por instrumento y no por familia.
  const SOPLAN_SIN_PARAR = /(bagpipe|gaita)/;

  function instrumentoDelSolista() {
    const canales = window.state?.channels || {};
    for (const pista of ['lead', 'solo', 'melody', 'instrument']) {
      const instrumento = String(canales[pista]?.instrument || '').toLowerCase();
      if (instrumento) return instrumento;
    }
    return '';
  }

  /**
   * Cuánto aire necesita el solista al final de la frase, en steps. El doble para quien
   * frota o sopla: con 3 de 64 (un 5 %) la línea sigue sonando ininterrumpida.
   * Knob: window.SOLO_BREATH_STEPS fija el valor a mano; window.SOLO_BREATH = false
   * vuelve al comportamiento anterior para todos.
   */
  // GÉNEROS DE MACHAQUE: aquí NO se toca el aire (2026-08-28). Su identidad es el
  // ostinato que no para — el propio repo lo tiene escrito en varios sitios ("ahí no
  // tener un tema que vuelve ES la identidad del género"). Darles respiración de frase
  // sería quitarles justo lo que son. El resto de electrónicos SÍ tienen lead melódico y
  // hoy tocan sin descanso: medido en fusión, ocupación del 92-93 % con el lead synth.
  const GENEROS_DE_MACHAQUE = /^(techno|hardtechno|minimal|gabber|hardcore|industrial|acid|psytrance|goa|drumandbass|dubstep|jungle|drill)$/;

  function esGeneroDeMachaque() {
    return GENEROS_DE_MACHAQUE.test(String(window.state?.autoComposerGenre || '').toLowerCase());
  }

  function pasosDeRespiracion() {
    if (Number.isFinite(Number(window.SOLO_BREATH_STEPS))) {
      return Math.max(1, Math.round(Number(window.SOLO_BREATH_STEPS)));
    }
    if (window.SOLO_BREATH === false) return BREATH_STEPS;
    const instrumento = instrumentoDelSolista();
    if (!instrumento || SOPLAN_SIN_PARAR.test(instrumento)) return BREATH_STEPS;
    if (SOLISTAS_QUE_RESPIRAN.test(instrumento)) return BREATH_STEPS * 2;
    // SOLISTA SINTÉTICO (2026-08-28, el usuario en fusión: "suenan los leads como a
    // medias, falta fraseo"). Un synth no se cansa, así que no necesita respirar por
    // fisiología… pero el que ESCUCHA sí necesita el hueco: una línea que ocupa el 93 %
    // del compás no tiene frases, tiene relleno. Con los 3 steps de siempre el aire era
    // el 5 % y la línea salía pegada al compás siguiente. 5 es la mitad de lo que se le
    // da a un violín: se nota el final de frase sin quitarle empuje al género.
    // Los de machaque quedan fuera: ahí no parar es la identidad.
    // APAGADO POR DEFECTO (2026-08-29): el usuario oyó 'todo ralentizado' en TODOS los
    // géneros tras esta tanda, y este cambio es de los que afectan al catálogo entero —
    // más aire en el lead se percibe como música que se arrastra. Queda como opt-in
    // (SOLO_BREATH_SINTETICO = true) hasta poder compararlo con calma.
    return BREATH_STEPS;
  }

  /**
   * Media respiración a mitad de frase, solo para quien frota o sopla: una frase real no
   * aguanta cuatro compases de un tirón. El compás 'mid' es el segundo de los cuatro, así
   * que esto convierte una frase de 4 en dos de 2 — que es como respira un instrumentista.
   */
  function pasosDeMediaRespiracion() {
    if (window.SOLO_BREATH === false) return 0;
    const instrumento = instrumentoDelSolista();
    if (!instrumento || SOPLAN_SIN_PARAR.test(instrumento)) return 0;
    if (SOLISTAS_QUE_RESPIRAN.test(instrumento)) return 2;
    // El synth también parte la frase de 4 compases en dos, pero con la mitad de hueco:
    // lo justo para que se oiga una coma, no un punto. Fuera en los de machaque.
    return 0;
  }

  /**
   * ARTICULACIÓN SEGÚN QUIÉN TOCA (2026-08-28). Segundo paso de lo mismo que la
   * respiración: hasta ahora NADIE consultaba qué instrumento iba a tocar la línea, así
   * que la misma escritura valía para un supersaw y para un violín. Y no valen igual:
   *
   *   · Un arco LIGA. Dos notas seguidas a distancia de grado conjunto se tocan en una
   *     sola arcada, sin hueco entre ellas. Escribirlas separadas obliga a un cambio de
   *     arco por nota — el sonido de alguien que estudia, exactamente lo que se oía.
   *   · Un arco no PICOTEA. Una nota de un solo step no le da tiempo ni a sonar; en el
   *     violín eso es un arañazo, mientras que en un pluck es su gracia.
   *
   * Se aplica solo a quien frota o sopla, y solo cuando las notas ya están contiguas o
   * casi: no inventa material ni cambia alturas, solo decide dónde acaba cada nota.
   * Knob: window.SOLO_ARTICULACION = false.
   */
  function articularSegunElSolista(notes) {
    if (window.SOLO_ARTICULACION === false) return notes;
    // Mismo criterio: el ligado del oud, del ney o del fiddle celta ya lo escribe su
    // idioma (meend, portamento, legato de sesión). Ligar por encima lo pisa.
    if (tieneIdiomaPropio()) return notes;
    const instrumento = instrumentoDelSolista();
    if (!instrumento || !SOLISTAS_QUE_RESPIRAN.test(instrumento)) return notes;

    const ordenadas = notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    for (let i = 0; i < ordenadas.length; i += 1) {
      const nota = ordenadas[i];
      const inicio = Math.round(Number(nota.startStep) || 0);
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      const siguiente = ordenadas[i + 1];

      // Sin nota siguiente (final de frase, donde ya está el aire): no se toca.
      if (!siguiente) continue;
      const inicioSiguiente = Math.round(Number(siguiente.startStep) || 0);
      const hueco = inicioSiguiente - (inicio + duracion);
      if (hueco < 0) continue;   // ya solapan: eso lo gobierna otra cosa

      const salto = Math.abs((Number(siguiente.pitch) || 0) - (Number(nota.pitch) || 0));
      // LIGADO: grado conjunto y a un paso o menos de distancia → una sola arcada.
      // Un hueco mayor es una decisión de frase (silencio escrito), no un descuido.
      if (salto <= 2 && hueco > 0 && hueco <= 1) {
        nota.durationSteps = inicioSiguiente - inicio;
        continue;
      }
      // SIN PICOTEO: una nota de un step no llega a sonar en un arco. Se estira a dos
      // si hay sitio, sin invadir la siguiente.
      if (duracion === 1 && hueco >= 1) nota.durationSteps = 2;
    }
    return notes;
  }

  /**
   * NOTAS DE PASO — que la línea ande en vez de saltar (2026-08-28, el usuario: "noto las
   * melodías poco fluidas, un poco ortopédicas").
   *
   * Medido en el lead de fusión: 16 % de grados conjuntos contra 45 % de terceras. Una
   * línea que se mueve por las notas del acorde suena a ejercicio de arpegios, no a
   * melodía — y eso, oído, es "ortopédico": va a trancos, sin andar. Lo que hace que una
   * melodía FLUYA es el movimiento conjunto, y el recurso de toda la vida para conseguirlo
   * sobre una armonía es la NOTA DE PASO: entre dos notas del acorde a distancia de
   * tercera, se mete la de la escala que hay en medio.
   *
   * Con cuidado, porque no todo salto quiere rellenarse:
   *   · solo terceras (2 grados de escala): las cuartas y quintas son gestos, y taparlas
   *     con notas de paso convierte un salto expresivo en una escala aburrida;
   *   · solo si HAY SITIO: la nota de paso vive en la mitad de la duración de la primera,
   *     así que hace falta que dure al menos dos pasos;
   *   · no siempre, sino en la mayoría (75 %): si se rellenaran todos, la línea pasaría de
   *     saltar sin parar a andar sin parar, que es el mismo defecto por el otro lado;
   *   · más floja que sus vecinas (velocity 0,82): una nota de paso ACOMPAÑA, no acentúa.
   * Knob: window.NOTAS_DE_PASO = false.
   */
  // GÉNEROS CON IDIOMA PROPIO — no se les toca la línea (2026-08-29, el usuario: "antes
  // componía más bonito", oyendo árabe). El maqam, el raga, la tonada celta y el flamenco
  // tienen motores melódicos propios, con sus adornos, sus microtonos y su gramática, y
  // llevan meses de ajuste fino. Las transformaciones GENÉRICAS de este archivo —notas de
  // paso diatónicas, ligado, respiración de frase occidental— están pensadas para música
  // que se escribe con otra lógica: una nota de paso en un taqsim no lo mejora, lo rompe.
  // Y una nota "de paso" calculada sobre doce semitonos ni siquiera existe en un maqam con
  // cuartos de tono. Regla: quien tiene idioma, manda su idioma.
  const GENEROS_CON_IDIOMA_PROPIO = /^(arabic|indian|celtic|celta|flamenco|medieval|gypsyswing|balkan|nativeamerican|world|asiandub|jazz|bossanova)$/;

  function tieneIdiomaPropio() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (GENEROS_CON_IDIOMA_PROPIO.test(genero)) return true;
    // Y cualquiera con maqam declarado aunque no esté en la lista: la pregunta la responde
    // el propio motor de afinación, que es quien lo sabe.
    return Boolean(window.MaqamTuning && typeof window.MaqamTuning.getGenreMaqamName === 'function'
      && window.MaqamTuning.getGenreMaqamName(genero));
  }

  function rellenarSaltosConNotasDePaso(notes) {
    if (tieneIdiomaPropio()) return notes;
    // Opt-in por lo mismo (2026-08-29): añade notas a TODAS las líneas del catálogo y no
    // se ha podido validar a oído. NOTAS_DE_PASO = true lo enciende.
    if (window.NOTAS_DE_PASO !== true) return notes;
    const escalaViva = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    const semis = (escalaViva && Array.isArray(escalaViva.semis) && escalaViva.semis.length >= 5)
      ? escalaViva.semis : [0, 2, 4, 5, 7, 9, 11];

    // LA TÓNICA ES LA DE LA CANCIÓN, NO LA NOTA DE ABAJO (corregido 2026-08-29, el usuario:
    // "hemos perdido belleza y gramática"). La primera versión construía la escala sobre la
    // nota inferior del salto —`claseTonica = bajo % 12`— cuando los grados de `semis` son
    // intervalos DESDE LA TÓNICA REAL. Resultado: se comprobaba la pertenencia a una escala
    // que no era la de la canción, y colaba como "nota de paso diatónica" notas AJENAS a la
    // tonalidad, en todas las líneas que pasan por aquí. Eso es exactamente perder la
    // gramática: la melodía sigue teniendo forma, pero deja de estar en tono.
    const claseTonica = (() => {
      const raiz = Number(window.state?.autoComposerPhraseRoot);
      const desplazamiento = Number(window.state?.autoComposerKeyShift) || 0;
      const base = Number.isFinite(raiz) ? raiz + desplazamiento : 0;
      return ((base % 12) + 12) % 12;
    })();
    // Las doce clases de altura que SÍ están en la escala de la canción, calculadas una vez.
    const clasesDeLaEscala = new Set(semis.map((grado) => (((claseTonica + grado) % 12) + 12) % 12));

    // La nota que la escala pone entre dos alturas, si es que hay exactamente una.
    const notaIntermedia = (desde, hasta) => {
      const bajo = Math.min(desde, hasta);
      const alto = Math.max(desde, hasta);
      if (alto - bajo < 3 || alto - bajo > 4) return null;   // solo terceras (3 o 4 semitonos)
      const enEscala = [];
      for (let candidata = bajo + 1; candidata < alto; candidata += 1) {
        if (clasesDeLaEscala.has(((candidata % 12) + 12) % 12)) enEscala.push(candidata);
      }
      return enEscala.length === 1 ? enEscala[0] : null;
    };

    const ordenadas = notes.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const conPaso = [];
    for (let i = 0; i < ordenadas.length; i += 1) {
      const nota = ordenadas[i];
      conPaso.push(nota);
      const siguiente = ordenadas[i + 1];
      if (!siguiente) continue;
      const inicio = Math.round(Number(nota.startStep) || 0);
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      if (duracion < 2) continue;                                   // sin sitio donde meterla
      if (inicio + duracion !== Math.round(Number(siguiente.startStep) || 0)) continue;  // solo si van pegadas
      const intermedia = notaIntermedia(Number(nota.pitch) || 0, Number(siguiente.pitch) || 0);
      if (intermedia === null) continue;
      if (tiradaDelCompas() > 0.75) continue;

      const mitad = Math.floor(duracion / 2);
      nota.durationSteps = mitad;
      conPaso.push({
        ...nota,
        id: `${nota.id || 'nota'}_paso`,
        pitch: intermedia,
        startStep: inicio + mitad,
        durationSteps: duracion - mitad,
        velocity: Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.82)),
      });
    }
    return conPaso;
  }

  function getSharedPhraseArc(absoluteBar) {
    const barInPhrase = ((Math.round(Number(absoluteBar) || 0) % PHRASE_BARS) + PHRASE_BARS) % PHRASE_BARS;
    return {
      phraseBars: PHRASE_BARS,
      barInPhrase,
      role: ROLE_BY_BAR[barInPhrase],
      tension: TENSION_BY_BAR[barInPhrase],
    };
  }

  /**
   * Aplica el arco de frase a las notas de un clip MIDI ({pitch, startStep,
   * durationSteps, velocity 1-127}). Devuelve el array de notas resultante
   * (puede ser uno nuevo si la respiración de cadencia quitó onsets).
   */
  function applySharedPhraseArcToClipNotes(notes, options = {}) {
    if (!Array.isArray(notes) || !notes.length) return notes;

    const stepsPerBar = Math.max(4, Math.round(Number(options.stepsPerBar) || 16));
    const clipStartBar = Math.max(0, Math.round(Number(options.startBar) || 0));
    const isLeadRole = options.role === 'lead';
    const amountRaw = Number(window.SHARED_PHRASE_ARC_AMOUNT);
    const arcAmount = Number.isFinite(amountRaw) ? Math.max(0, Math.min(1, amountRaw)) : 1;

    // Componente MACRO (EmotionDirector): tensión de la canción en el compás
    // ABSOLUTO de cada nota. atBar recorre el perfil macro en cada llamada →
    // memoizar por compás (un clip solo toca 1-8 compases distintos).
    const emotionArcAmountRaw = Number(window.EMOTION_ARC_AMOUNT);
    // El Director Artístico (F5) ensancha o aplana el arco macro según la
    // intención (épica ×1.25, hipnótica ×0.5 — su drama es la constancia).
    const directorArcKnob = (typeof window.ArtisticDirector?.getKnob === "function")
      ? window.ArtisticDirector.getKnob("arco", 1) : 1;
    const emotionArcAmount = (Number.isFinite(emotionArcAmountRaw)
      ? Math.max(0, Math.min(1, emotionArcAmountRaw)) : 1) * directorArcKnob;
    // El BAJO queda FUERA del arco macro: es el suelo — su nivel lo gobierna el
    // sistema de mezcla por rol (techo de bass), y +10% de velocity en los drops
    // lo volvía "alto y violento, tapa al resto" (feedback a oído). Conserva el
    // arco de FRASE (±7%, respiración local) que siempre tuvo.
    const emotionArcOn = window.EMOTION_ARC !== false
      && true
      && emotionArcAmount > 0
      && options.role !== "bass"
      && typeof window.EmotionDirector?.atBar === "function";
    const macroTensionByBar = new Map();
    const macroVelocityMulAtBar = (absoluteBar) => {
      if (!emotionArcOn) return 1;
      if (!macroTensionByBar.has(absoluteBar)) {
        const tension = Number(window.EmotionDirector.atBar(absoluteBar)?.tension);
        macroTensionByBar.set(absoluteBar, Number.isFinite(tension) ? Math.max(0, Math.min(1, tension)) : null);
      }
      const cachedTension = macroTensionByBar.get(absoluteBar);
      if (cachedTension === null) return 1;
      // tensión 0 → ×0.90 (valle blando); 1 → ×1.10 (clímax que empuja). Más ancho
      // que el arco de frase (±7%): este es el viaje de la canción entera.
      return 1 + ((0.90 + cachedTension * 0.20) - 1) * emotionArcAmount;
    };

    // 1) Arco de dinámica: frase (local) × macro (canción) para todas las voces.
    for (const note of notes) {
      const noteStep = Number(note?.startStep);
      if (!note || !Number.isFinite(noteStep)) continue;
      const absoluteBarOfNote = clipStartBar + Math.floor(Math.max(0, noteStep) / stepsPerBar);
      const arc = getSharedPhraseArc(absoluteBarOfNote);
      // tensión 1.0 → ×1.06 (clímax); tensión 0.35 → ×0.969 (preparación). Sutil:
      // el peso grande por sección ya lo pone SectionOrchestration/energy.
      const arcVelocityMul = (1 + ((0.92 + arc.tension * 0.14) - 1) * arcAmount)
        * macroVelocityMulAtBar(absoluteBarOfNote);
      // El solista sube con la rodilla del techo (AcabadoFraseoYDinamica.multiplicarLaFuerza, 2026-12-18): el arco
      // llega a ×1,17 en el clímax y, cortado en 127, empataba la cumbre con la nota de paso.
      note.velocity = (isLeadRole && window.AcabadoFraseoYDinamica?.multiplicarLaFuerza)
        ? window.AcabadoFraseoYDinamica.multiplicarLaFuerza(Number(note.velocity) || 90, arcVelocityMul, 'lead')
        : Math.max(1, Math.min(127, Math.round((Number(note.velocity) || 90) * arcVelocityMul)));
    }
    // GESTO DE CIERRE (dramaturgia F4 — "FINAL-SECO", TODAS las voces): si el clip
    // contiene el ÚLTIMO compás de la canción (ciclo macro), la última nota de esta
    // voz se TIENDE (el acorde/nota final que se apaga, no un corte) con morendo.
    // No depende del lead: el plan de capas lo veta en el outro de varios géneros —
    // en electrónica cierran pad/chords, y eso es idiomático.
    // El compás final REAL lo publica apply-macro-structure (el total "puro" de
    // getAutoComposerMacroTotalBars no coincide con el ciclo efectivo — medido).
    const cycleEndBarAbs = Number(window.state?.autoComposerCycleEndBarAbs);
    if (Number.isFinite(cycleEndBarAbs)
        && clipStartBar <= cycleEndBarAbs) {
      // Última nota del clip y hasta dónde llega el material. El último compás de
      // la canción suele quedar SIN onsets (generadores de 1 compás, cadencia que
      // recorta) → no se busca una nota EN el compás final: se tiende la última
      // nota REAL hasta el final de la canción (la nota que cierra cantando).
      let closingNote = null;
      for (const note of notes) {
        const noteStep = Number(note?.startStep);
        if (!note || !Number.isFinite(noteStep)) continue;
        if (!closingNote || noteStep > Number(closingNote.startStep)) closingNote = note;
      }
      const lastNoteBar = closingNote
        ? clipStartBar + Math.floor(Math.max(0, Number(closingNote.startStep)) / stepsPerBar)
        : -1;
      // Solo si el material alcanza el final (o su compás anterior): un clip cuyo
      // contenido murió mucho antes no debe resucitar con una nota eterna.
      if (closingNote && lastNoteBar >= cycleEndBarAbs - 1 && lastNoteBar <= cycleEndBarAbs) {
        const closingStep = Number(closingNote.startStep);
        const songEndStep = (cycleEndBarAbs - clipStartBar + 1) * stepsPerBar;
        // El Director Artístico (F5) gradúa la despedida: la íntima se apaga
        // larga (×1.5), la visceral corta (×0.6) — el cap absoluto sigue en 2 compases.
        const cierreKnob = (typeof window.ArtisticDirector?.getKnob === "function")
          ? window.ArtisticDirector.getKnob("cierre", 1) : 1;
        const sustainSteps = Math.min(2 * stepsPerBar,
          Math.max(6, Math.round((songEndStep - closingStep) * cierreKnob)));
        closingNote.durationSteps = Math.max(Number(closingNote.durationSteps) || 1, sustainSteps);
        closingNote.velocity = Math.max(1, Math.round((Number(closingNote.velocity) || 90) * 0.8));
      }
    }

    if (!isLeadRole) return notes;
    // La articulación va ANTES de la respiración: ligar puede alargar notas hasta el
    // borde del compás, y es la respiración la que después recorta lo que invada su
    // hueco. Al revés, el ligado se comería el aire recién abierto.
    // Primero se rellenan los saltos (la línea aprende a andar), luego se articula
    // (ligados) y por último respira. Ese orden importa: las notas de paso nuevas también
    // merecen ligarse, y el hueco de respiración se abre al final sobre el material ya
    // completo — al revés, el relleno se comería el aire recién hecho.
    notes = rellenarSaltosConNotasDePaso(notes);
    notes = articularSegunElSolista(notes);

    // 2) Respiración de cadencia (solo lead).
    const lastStep = notes.reduce((max, note) => Math.max(max, Number(note?.startStep) || 0), 0);
    const totalBars = Math.floor(lastStep / stepsPerBar) + 1;
    let resultNotes = notes;
    // LA NOTA DE LLEGADA SE OYE LLEGAR (2026-12-25, juez de caras: highlife FRASE-SIN-REPOSO, 0-21 % de frases que aterrizan). El
    // saxo respira seis pasos; en la célula de highlife la frase aterriza en el 3 con una nota larga, y el aire empezaba dos
    // pasos después: la llegada quedaba igual de corta que las demás. La última nota del compás guarda al menos una negra
    // (la misma medida que el cierre sostenido de abajo) y el aire va detrás. Solo en afrobeats, que es donde se midió.
    const laLlegadaGuardaSuNegra = /^afrobeats$/.test(String(window.state?.autoComposerGenre || '').toLowerCase());
    const cierreMinimoDe = (nota, notasDelCompas) => (laLlegadaGuardaSuNegra && notasDelCompas.every((otra) => Number(otra.startStep) <= Number(nota.startStep))
      ? Math.min(Number(nota.durationSteps) || 1, Math.round(stepsPerBar / 4)) : 1);
    const respiracionDeCadencia = pasosDeRespiracion();
    const respiracionDeMedia = pasosDeMediaRespiracion();
    for (let localBar = 0; localBar < totalBars; localBar += 1) {
      const papelDelCompas = getSharedPhraseArc(clipStartBar + localBar).role;
      const esCadencia = papelDelCompas === 'cadence';
      const esMediaFrase = papelDelCompas === 'mid' && respiracionDeMedia > 0;
      if (!esCadencia && !esMediaFrase) continue;
      const pasosDeAire = esCadencia ? respiracionDeCadencia : respiracionDeMedia;
      const barStartStep = localBar * stepsPerBar;
      const barEndStep = barStartStep + stepsPerBar;
      const breathStartStep = barEndStep - pasosDeAire;
      const notesInBar = resultNotes.filter((note) => {
        const noteStep = Number(note?.startStep);
        return Number.isFinite(noteStep) && noteStep >= barStartStep && noteStep < barEndStep;
      });
      // Compás ya ralo → no QUITAR onsets (el silencio forzado sobre 2-3 notas suena a
      // error)… pero si una de esas pocas notas es LARGA y su cola cruza la ventana de
      // respiración de lado a lado, recortarla sí es respirar (2026-08-04): el wobble de
      // dubstep tiene 2-3 notas por compás y este guard lo dejaba al 98 % de ocupación
      // toda la canción — el compás de cadencia acababa pegado al siguiente sin un
      // milímetro de aire. Recortar una cola no es borrar material: es articulación.
      if (notesInBar.length < 4) {
        for (const note of notesInBar) {
          const noteStep = Number(note.startStep);
          const noteEnd = noteStep + (Number(note.durationSteps) || 1);
          if (noteStep < breathStartStep && noteEnd > barEndStep - 1) {
            note.durationSteps = Math.max(1, breathStartStep - noteStep);
          }
        }
        continue;
      }
      const carvedOnsets = notesInBar.filter((note) => Number(note.startStep) >= breathStartStep);
      // Sin onsets EN la ventana no hay nada que quitar… pero la respiración sigue
      // debiéndose: el patrón 0/4/8/12 con duraciones de 4 (el wobble, muchos hooks a
      // negras) no arranca ninguna nota en los últimos 3 steps y la cola de la última
      // llega pegada al compás siguiente — este `continue` lo dejaba al 98 % de
      // ocupación con la respiración "aplicada" (2026-08-04). Recortar la cola al borde
      // del hueco ES la respiración cuando no hay onsets que tallar.
      if (!carvedOnsets.length) {
        for (const note of notesInBar) {
          const noteStep = Number(note.startStep);
          const noteEnd = noteStep + (Number(note.durationSteps) || 1);
          if (noteEnd > breathStartStep) note.durationSteps = Math.max(cierreMinimoDe(note, notesInBar), breathStartStep - noteStep);
        }
        continue;
      }
      if (carvedOnsets.length >= notesInBar.length) continue;
      resultNotes = resultNotes.filter((note) => !carvedOnsets.includes(note));
      // La última nota superviviente del compás se tiende hasta el hueco: la frase
      // acaba cantando, y los BREATH_STEPS finales quedan de silencio real.
      let lastSurvivor = null;
      for (const note of resultNotes) {
        const noteStep = Number(note?.startStep);
        if (!Number.isFinite(noteStep) || noteStep < barStartStep || noteStep >= breathStartStep) continue;
        if (!lastSurvivor || noteStep > Number(lastSurvivor.startStep)) lastSurvivor = note;
      }
      // CIERRE SOSTENIDO, no picotazo (2026-08-05, sonda de frases: al abrir el hueco en
      // la familia techno el 67 % de las frases acababa en nota CORTA — la superviviente
      // arrancaba pegada a la ventana y "tenderla" eran 1-3 pasos). Una cadencia canta:
      // si el cierre queda por debajo de ~¼ de compás, se talla también esa nota tardía
      // y cierra la ANTERIOR, que sí tiene sitio para sostener. Con el guard de compás
      // ralo intacto: nunca se baja de 2 notas en el compás.
      const MIN_CLOSE_STEPS = Math.max(3, Math.round(stepsPerBar / 4));
      while (lastSurvivor) {
        const sustainDisponible = breathStartStep - Number(lastSurvivor.startStep);
        if (sustainDisponible >= MIN_CLOSE_STEPS) break;
        const enElCompas = resultNotes.filter((note) => {
          const noteStep = Number(note?.startStep);
          return Number.isFinite(noteStep) && noteStep >= barStartStep && noteStep < breathStartStep;
        });
        if (enElCompas.length <= 2) break;   // compás ya ralo: mejor cierre corto que hueco
        resultNotes = resultNotes.filter((note) => note !== lastSurvivor);
        lastSurvivor = null;
        for (const note of resultNotes) {
          const noteStep = Number(note?.startStep);
          if (!Number.isFinite(noteStep) || noteStep < barStartStep || noteStep >= breathStartStep) continue;
          if (!lastSurvivor || noteStep > Number(lastSurvivor.startStep)) lastSurvivor = note;
        }
      }
      if (lastSurvivor) {
        const sustainSteps = breathStartStep - Number(lastSurvivor.startStep);
        // Math.max → asignación EXACTA (2026-08-04, informe integral): con Math.max, una
        // nota superviviente más larga que el hueco (el wobble de dubstep, los hooks
        // sostenidos de techhouse) ATRAVESABA la ventana de respiración sonando — el
        // comentario de abajo prometía "silencio real" y el código no lo garantizaba.
        // Medido: dubstep al 98 % de ocupación y techhouse al 95 % CON la respiración
        // aplicada; punk (notas cortas) sí respiraba. Tender también es recortar.
        lastSurvivor.durationSteps = Math.max(1, sustainSteps);
        // Y cualquier otra nota del compás cuya cola invada la ventana se recorta al
        // borde: el hueco es de TODAS las notas del lead, no solo de la última.
        for (const note of resultNotes) {
          const noteStep = Number(note?.startStep);
          if (!Number.isFinite(noteStep) || noteStep < barStartStep || noteStep >= breathStartStep || note === lastSurvivor) continue;
          const noteEnd = noteStep + (Number(note.durationSteps) || 1);
          if (noteEnd > breathStartStep) note.durationSteps = Math.max(1, breathStartStep - noteStep);
        }
        // 3) RESOLUCIÓN DE CADENCIA (gramática de frase, paso 2 del plan de
        // belleza): la nota que "acaba cantando" podía quedarse en CUALQUIER
        // grado de la escala (2ª, 6ª…) = frase sin cerrar, la causa melódica
        // del "correcto pero frío". Si no es ya nota del acorde del compás de
        // cadencia, se GUÍA a la más cercana (tónica/3ª/5ª, plegadas a su
        // octava) con dos reglas clásicas: corrección sutil (nunca saltos
        // >3 semitonos — es un empujón, no una reescritura) y SENSIBLE: si
        // está a 1-2 semitonos bajo la tónica, resuelve ARRIBA a la tónica
        // aunque otra nota del acorde quede más cerca. Determinista.
        resolverCadencia(lastSurvivor, localBar, options);
      }
    }

    return resultNotes;
  }

  function resolverCadencia(notaFinal, localBar, options) {
    const stats = window.__cadenceResolutionStats || (window.__cadenceResolutionStats = {
      evaluadas: 0, sinAcorde: 0, yaAcorde: 0, resueltas: 0, lejos: 0,
    });
    stats.evaluadas += 1;
    const raizCruda = Array.isArray(options.chordRootPerBar)
      ? Number(options.chordRootPerBar[localBar]) : NaN;
    const pitchActual = Number(notaFinal.pitch);
    if (!Number.isFinite(raizCruda) || !Number.isFinite(pitchActual)) { stats.sinAcorde += 1; return; }
    // Tonos del acorde como CLASES (módulo 12) sobre la raíz del compás: tónica,
    // ambas terceras (el snap a escala del final decide mayor/menor de facto) y 5ª.
    const claseRaiz = ((raizCruda % 12) + 12) % 12;
    const clasePitch = ((pitchActual % 12) + 12) % 12;
    const clasesAcorde = [0, 3, 4, 7].map((i) => (claseRaiz + i) % 12);
    if (clasesAcorde.includes(clasePitch)) { stats.yaAcorde += 1; return; }
    // Distancia con envolvente circular (subir o bajar, lo más corto).
    const distanciaCircular = (desde, hasta) => {
      const d = ((hasta - desde) % 12 + 12) % 12;
      return d <= 6 ? d : d - 12; // [-5..6]: positivo = subir
    };
    // SENSIBLE primero: 1-2 semitonos bajo la tónica → arriba a la tónica.
    const haciaTonica = distanciaCircular(clasePitch, claseRaiz);
    let movimiento = null;
    if (haciaTonica === 1 || haciaTonica === 2) {
      movimiento = haciaTonica;
    } else {
      // Nota del acorde más cercana; empate → prefiere la tónica (orden del array).
      let mejor = null;
      for (const clase of [clasesAcorde[0], clasesAcorde[3], clasesAcorde[1], clasesAcorde[2]]) {
        const d = distanciaCircular(clasePitch, clase);
        if (mejor === null || Math.abs(d) < Math.abs(mejor)) mejor = d;
      }
      movimiento = mejor;
    }
    if (movimiento === null || Math.abs(movimiento) > 3) { stats.lejos += 1; return; }
    notaFinal.pitch = Math.max(24, Math.min(100, pitchActual + movimiento));
    stats.resueltas += 1;
  }

  window.getSharedPhraseArc = getSharedPhraseArc;
  window.applySharedPhraseArcToClipNotes = applySharedPhraseArcToClipNotes;
  console.log('[AutoComposer.SharedPhraseArc] Modulo cargado');
})();
