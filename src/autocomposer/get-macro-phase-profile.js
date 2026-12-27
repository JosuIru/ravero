/**
 * AUTO-MIGRATED: getAutoComposerMacroPhaseProfile (Fase 3)
 */
(function() {
  'use strict';

  // Carácter energético idiomático POR GÉNERO. Modula la curva de fases macro
  // (energy/intensity/tempo) según el género, en vez de dejar a todos con la misma
  // curva neutra. Es la vía VIVA y segura para "energía por género": actúa SOLO
  // sobre el perfil de fases (lo consume apply-macro-structure cada compás), NO
  // toca state.autoComposerSongForm — así NO activa bandLikeMode ni la coerción de
  // género (efectos colaterales de forzar songForm). El BPM base ya lo da
  // getAutoDjSimpleGenreDefaultBpm; esto modela la INTENSIDAD/empuje relativo.
  // Factores cerca de 1.0 = sutil a propósito (la curva por fase ya hace el grueso).
  // (Knob GENRE_ENERGY_PROFILE_ENABLED maduro, inlineado el 2026-10-17.)
  // Géneros sin entrada usan factores neutros (1.0) → comportamiento previo.
  const GENRE_ENERGY_PROFILES = {
    // Electrónica de pista intensa: más empuje y energía sostenida.
    techno:      { energy: 1.08, intensity: 1.10, tempo: 1.10, stability: 0.96 },
    hardtechno:  { energy: 1.12, intensity: 1.14, tempo: 1.12, stability: 0.92 },
    // Industrial faltaba (caía a 1.0 plano = sin respiración de fases): empuje alto
    // sostenido, máquina implacable, algo menos estable que techno.
    industrial:  { energy: 1.10, intensity: 1.13, tempo: 1.05, stability: 0.93 },
    gabber:      { energy: 1.14, intensity: 1.16, tempo: 1.12, stability: 0.9 },
    hardcore:    { energy: 1.14, intensity: 1.15, tempo: 1.1,  stability: 0.9 },
    acid:        { energy: 1.06, intensity: 1.08, tempo: 1.06, stability: 0.95 },
    psytrance:   { energy: 1.08, intensity: 1.10, tempo: 1.10, stability: 0.94 },
    goa:         { energy: 1.08, intensity: 1.10, tempo: 1.08, stability: 0.94 },
    trance:      { energy: 1.05, intensity: 1.06, tempo: 1.04, stability: 0.97 },
    drumandbass: { energy: 1.10, intensity: 1.12, tempo: 1.10, stability: 0.94 },
    dubstep:     { energy: 1.08, intensity: 1.12, tempo: 1.04, stability: 0.92 },
    // ('festival' eliminado: no es clave de STYLE_POOLS — el género es 'edm' y ya tiene fila abajo.)
    // Bandas/urbano con empuje medio-alto.
    metal:       { energy: 1.10, intensity: 1.12, tempo: 1.06, stability: 0.92 },
    punk:        { energy: 1.10, intensity: 1.12, tempo: 1.08, stability: 0.92 },
    hardrock:    { energy: 1.06, intensity: 1.08, tempo: 1.02, stability: 0.95 },
    rock:        { energy: 1.03, intensity: 1.04, tempo: 1.0,  stability: 0.97 },
    drill:       { energy: 1.02, intensity: 1.06, tempo: 1.0,  stability: 0.95 },
    trap:        { energy: 1.0,  intensity: 1.04, tempo: 1.0,  stability: 0.96 },
    salsa:       { energy: 1.12, intensity: 1.12, tempo: 1.05, stability: 0.88 },
    latin:       { energy: 1.06, intensity: 1.06, tempo: 1.02, stability: 0.9 },
    // Calmados/atmosféricos: menos empuje, más estabilidad.
    ambient:     { energy: 0.78, intensity: 0.78, tempo: 0.8,  stability: 1.0 },
    lofi:        { energy: 0.82, intensity: 0.82, tempo: 0.84, stability: 1.0 },
    chillout:    { energy: 0.84, intensity: 0.84, tempo: 0.86, stability: 1.0 },
    // intensity 0.72→0.84: el toque ÉPICO — más contraste entre valle y clímax de
    // las fases macro (la energía media sigue baja: flota, pero las olas SUBEN).
    ingravidez:  { energy: 0.7,  intensity: 0.84, tempo: 0.72, stability: 0.86 },
    deephouse:   { energy: 0.92, intensity: 0.92, tempo: 0.94, stability: 0.99 },
    dark:        { energy: 0.9,  intensity: 0.92, tempo: 0.92, stability: 0.98 },
    synthwave:   { energy: 0.95, intensity: 0.95, tempo: 0.94, stability: 0.98 },
    reggae:      { energy: 1.0,  intensity: 0.98, tempo: 0.95, stability: 1.0 },
    // Taqsim árabe: crece en densidad/registro hacia el clímax; el drone mantiene
    // estabilidad alta. El grueso del arco lo hace la curva de fases arabic-journey;
    // esto da el empuje de intensidad que hoy falta (sin entrada = plano ~0.42).
    arabic:      { energy: 1.04, intensity: 1.08, tempo: 1.0,  stability: 1.0 },
    // ÉPICOS de vocación (estaban PLANOS a 1.0 — sin contraste valle/clímax — los
    // tres géneros que más lo necesitan): intensity alta + stability baja = las
    // fases macro respiran A LO GRANDE. Van con songForm cinematic_drop automático.
    cinematic:   { energy: 1.0,  intensity: 1.18, tempo: 0.95, stability: 0.85 },
    orchestral:  { energy: 0.98, intensity: 1.14, tempo: 0.96, stability: 0.88 },
    classical:   { energy: 0.92, intensity: 1.08, tempo: 0.94, stability: 0.9 },
    // Resto de géneros que caían a 1.0 plano:
    edm:         { energy: 1.08, intensity: 1.12, tempo: 1.06, stability: 0.94 },
    // Fusión (2026-09-03, 'falta contundencia y dramaturgia'): caía a 1.0 plano. Mismo
    // trato que los épicos: intensidad alta y estabilidad baja = fases que respiran a lo
    // grande, que es lo que hace que el drop de la máquina caiga sobre un valle de banda.
    fusion:      { energy: 1.10, intensity: 1.16, tempo: 1.0,  stability: 0.86 },
    breakbeat:   { energy: 1.06, intensity: 1.08, tempo: 1.06, stability: 0.94 },
    hiphop:      { energy: 1.0,  intensity: 1.02, tempo: 1.0,  stability: 0.96 },
    newage:      { energy: 0.8,  intensity: 0.9,  tempo: 0.82, stability: 0.95 },
    world:       { energy: 0.98, intensity: 1.04, tempo: 1.0,  stability: 0.94 },
    indian:      { energy: 0.96, intensity: 1.06, tempo: 0.96, stability: 0.92 },
    nativeamerican: { energy: 0.86, intensity: 0.9, tempo: 0.9, stability: 0.96 },
    minimal:     { energy: 0.96, intensity: 0.98, tempo: 1.0,  stability: 0.99 },
    pop:         { energy: 1.02, intensity: 1.05, tempo: 1.0,  stability: 0.96 },
    soul:        { energy: 0.98, intensity: 1.02, tempo: 0.98, stability: 0.96 },
    jazz:        { energy: 0.94, intensity: 1.0,  tempo: 0.96, stability: 0.95 },
    blues:       { energy: 0.96, intensity: 1.0,  tempo: 0.96, stability: 0.95 },
    funkrock:    { energy: 1.06, intensity: 1.08, tempo: 1.02, stability: 0.94 },
    grunge:      { energy: 1.05, intensity: 1.08, tempo: 1.0,  stability: 0.93 },
    bossanova:   { energy: 0.9,  intensity: 0.94, tempo: 0.92, stability: 0.98 },
    // acustico FALTABA (2026-08-24): canción de autor — calmo pero PRESENTE (la voz
    // manda), muy estable: las fases respiran por dinámica, no por empuje.
    acustico:    { energy: 0.88, intensity: 0.9,  tempo: 0.92, stability: 1.0 },
    // Groove medio.
    house:       { energy: 1.0,  intensity: 1.02, tempo: 1.0,  stability: 0.98 },
    techhouse:   { energy: 1.0,  intensity: 1.02, tempo: 1.0,  stability: 0.98 },
    funk:        { energy: 1.02, intensity: 1.04, tempo: 1.0,  stability: 0.97 },
    // CUATRO «DE SERIE» (2026-10-27, auditoría de géneros: caían a 1.0 plano, sin carácter de fases).
    country:     { energy: 1.0,  intensity: 1.02, tempo: 1.0,  stability: 0.97 },   // pulso estable, poco drama
    gospel:      { energy: 1.04, intensity: 1.08, tempo: 0.98, stability: 0.94 },   // crece hacia el clímax, se abre
    rnb:         { energy: 0.94, intensity: 1.0,  tempo: 0.94, stability: 0.97 },   // laid back, contenido
    disco:       { energy: 1.06, intensity: 1.06, tempo: 1.02, stability: 0.96 },   // pista: empuje sostenido
    afrobeats:   { energy: 1.0,  intensity: 1.02, tempo: 1.0,  stability: 0.98 },
    reggaeton:   { energy: 1.0,  intensity: 1.02, tempo: 1.0,  stability: 0.98 },
    ska:         { energy: 1.04, intensity: 1.05, tempo: 1.02, stability: 0.97 },
    // Folk atlántico: vivo y bailable (jig/reel) pero acústico, sin la dureza de la
    // electrónica; el aire/balada baja por la curva de fases, no por el perfil base.
    celtic:      { energy: 1.02, intensity: 1.06, tempo: 1.0,  stability: 0.95 },
    // Balcánico: enérgico y bailable (horo/brass band) — algo más intenso que celta,
    // acústico pero con empuje; el aksak ya da el nervio.
    balkan:      { energy: 1.10, intensity: 1.12, tempo: 1.0,  stability: 0.92 },
    balkanbeats: { energy: 1.10, intensity: 1.12, tempo: 1.04, stability: 0.92 },
    asiandub:    { energy: 1.10, intensity: 1.12, tempo: 1.06, stability: 0.92 },
    jungle:      { energy: 1.14, intensity: 1.12, tempo: 1.02, stability: 0.90 },
    raggamuffin: { energy: 1.06, intensity: 1.05, tempo: 1.00, stability: 1.00 },
    gypsyswing:  { energy: 1.06, intensity: 1.08, tempo: 1.0,  stability: 0.93 },
    flamenco:    { energy: 1.06, intensity: 1.10, tempo: 1.0,  stability: 0.92 },
  };

  // ══ TRES FORMAS QUE NO SON LA MISMA ══════════════════════════════════════════════
  // (2026-09-15, el usuario: "los segmentos de las partes de las canciones predecibles
  // también????"). Lo eran, y se podía contar: las OCHO formas que había son
  // intro→groove→build→(build)→break→peak→outro, con el break SIEMPRE entre el 58 % y el
  // 74 % y siempre seguido del pico. Da igual el género y la cara: quien escucha un rato
  // aprende dónde va a caer el hueco y deja de haber sorpresa. Estas tres rompen justo eso,
  // y no por capricho: cada una es una dramaturgia real de su música.

  // EL BREAK DE TAQSIM (2026-10-01, decisión del usuario). El arco árabe sube sin parar —"el
  // taqsim no rompe; respira sin caer"— y medido suena así: una subida de 40 compases a densidad
  // constante y el punto más vacío al 98 % del más lleno; el pico llega sin respiro previo. Pero
  // en la música árabe de ESCUCHA el respiro existe y tiene nombre: la banda se retira y el
  // solista improvisa sobre el bordón antes de la última subida. El usuario lo quiso solo ahí:
  // en las caras de escucha (taqsim, saba, andalusi) y no en todas las canciones —dos de cada
  // tres, por sorteo estable de canción—; las de baile (baladi, shaabi) conservan su subida
  // continua, que es la que se afinó a oído. El break parte la segunda subida: ocho compases de
  // valle y la subida final más corta, hacia el mismo pico.
  const CARAS_ARABES_DE_ESCUCHA = new Set(['taqsim', 'saba', 'andalusi']);
  function conBreakDeTaqsim(perfilContinuo) {
    const receta = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    const cara = String((receta && (receta.name || receta.subgenre)) || '').toLowerCase();
    // EL DUB SIEMPRE TIENE SU «VERSION» (2026-10-26, censo SIN-RESPIRO en raga-dub, meditación y steppers: valle 64 %,
    // las seis melódicas sonando en las doce frases). asiandub comparte la forma arabic-journey con arabic e indian,
    // y el break de taqsim solo lo tenían las caras árabes, dos de cada tres canciones. En un dub el hueco no es
    // opcional: es el momento en que se quitan los instrumentos y queda el bajo con la batería y el eco. Break
    // fijo y algo más largo que el del taqsim (ocho compases de 96), justo antes del último empujón.
    const esDub = String((window.state || {}).autoComposerGenre || '').toLowerCase() === 'asiandub';
    // …Y EL SHAABI (2026-12-07, juez de caras, «sin respiro»; el usuario: «dale a todo»). Medidas sus canciones 1, 2 y 3:
    // valle del 84, 70 y 75 % —un pico de 36-40 compases con todo sonando—, cuando en las caras de banda la canción 2 sí
    // respira. La música de boda de calle para y deja solo al solista antes del último empujón: break en todas.
    // baladi (mismo día): 82, 80 y 75 % en sus tres primeras canciones. La danza oriental para y el taqsim sale solo.
    // …Y LA DANZA INDIA (2026-12-26, juez: SIN-RESPIRO en sus dos primeras canciones, valle 62 y 75 %, sin ningún break en la
    // forma). Es la otra cara de baile de esta forma: el tihai cierra, la tabla para y queda la melodía sola antes del final.
    const danzaIndia = cara === 'danza' && String((window.state || {}).autoComposerGenre || '').toLowerCase() === 'indian';
    const siempreRespira = esDub || danzaIndia || cara === 'shaabi' || cara === 'baladi';
    if (!siempreRespira && !CARAS_ARABES_DE_ESCUCHA.has(cara)) return perfilContinuo;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    if (!siempreRespira && ((cancion * 2654435761) >>> 0) % 3 === 0) return perfilContinuo;   // una de cada tres, sin break
    const finDelBreak = esDub ? 0.72 : 0.70;
    return perfilContinuo.flatMap((fase) => {
      if (!(fase.key === 'build' && fase.start >= 0.6)) return [fase];
      return [
        { key: 'break', start: 0.62, end: finDelBreak, energy: esDub ? 0.30 : 0.34, intensity: 0.32, stability: 0.90, hook: 0.50, tempoRps: 0.8 },
        { ...fase, start: finDelBreak },
      ];
    });
  }

  const PERFILES_DE_FORMA = {
    // SIN RESPIRO — el techno que no se corta nunca (Berghain, Sleeparchive, el minimal de
    // madrugada). No hay breakdown: la tensión sube por TEXTURA y se queda arriba. Meterle un
    // hueco a esto es traicionarlo; el viaje está en que no lo haya. Dos picos seguidos con
    // una meseta entre ellos, y el final se apaga sin caída dramática.
    'sin-respiro': [
        { key: "intro",  start: 0.00, end: 0.16, energy: 0.38, intensity: 0.34, stability: 0.94, hook: 0.22, tempoRps: 0.8 },
        { key: "groove", start: 0.16, end: 0.42, energy: 0.62, intensity: 0.60, stability: 0.90, hook: 0.34, tempoRps: 1.1 },
        { key: "build",  start: 0.42, end: 0.60, energy: 0.78, intensity: 0.76, stability: 0.84, hook: 0.46, tempoRps: 1.4 },
        { key: "peak",   start: 0.60, end: 0.78, energy: 0.93, intensity: 0.92, stability: 0.76, hook: 0.62, tempoRps: 1.8 },
        { key: "peak",   start: 0.78, end: 0.94, energy: 0.97, intensity: 0.96, stability: 0.70, hook: 0.70, tempoRps: 1.9 },
        { key: "outro",  start: 0.94, end: 1.01, energy: 0.58, intensity: 0.52, stability: 0.90, hook: 0.40, tempoRps: 1.0 },
    ],
    // CORTE TEMPRANO — el hueco llega cuando nadie lo espera, al 28 %, y después se construye
    // sin parar hasta el final. Es el "false start" del UK garage y del big beat: el tema
    // arranca, te lo quitan enseguida, y a partir de ahí todo es subida. Invierte la
    // expectativa aprendida: el que ya sabe que el break va al 65 % se queda esperándolo.
    'corte-temprano': [
        { key: "intro",  start: 0.00, end: 0.12, energy: 0.40, intensity: 0.36, stability: 0.90, hook: 0.34, tempoRps: 0.9 },
        { key: "groove", start: 0.12, end: 0.28, energy: 0.66, intensity: 0.64, stability: 0.80, hook: 0.56, tempoRps: 1.3 },
        { key: "break",  start: 0.28, end: 0.38, energy: 0.26, intensity: 0.24, stability: 0.92, hook: 0.44, tempoRps: 0.9 },
        { key: "build",  start: 0.38, end: 0.58, energy: 0.64, intensity: 0.62, stability: 0.74, hook: 0.62, tempoRps: 1.4 },
        { key: "build",  start: 0.58, end: 0.76, energy: 0.82, intensity: 0.80, stability: 0.64, hook: 0.76, tempoRps: 1.7 },
        { key: "peak",   start: 0.76, end: 0.95, energy: 0.98, intensity: 0.97, stability: 0.54, hook: 0.92, tempoRps: 2.1 },
        { key: "outro",  start: 0.95, end: 1.01, energy: 0.52, intensity: 0.46, stability: 0.88, hook: 0.44, tempoRps: 1.0 },
    ],
    // DOBLE CAÍDA — dos drops. El primero llega pronto y completo; luego un hueco CORTO y seco
    // (un octavo de canción, la mitad que un breakdown normal) y el segundo drop, que es el
    // grande. Es la estructura del EDM moderno y de medio dubstep, y la gracia está en que el
    // primer pico enseña la carta y el segundo la sube: cuando vuelve, ya sabes lo que viene y
    // aun así pega más.
    'doble-caida': [
        { key: "intro",  start: 0.00, end: 0.10, energy: 0.36, intensity: 0.32, stability: 0.90, hook: 0.32, tempoRps: 0.9 },
        { key: "groove", start: 0.10, end: 0.26, energy: 0.58, intensity: 0.56, stability: 0.82, hook: 0.52, tempoRps: 1.2 },
        { key: "build",  start: 0.26, end: 0.40, energy: 0.78, intensity: 0.76, stability: 0.68, hook: 0.70, tempoRps: 1.6 },
        { key: "peak",   start: 0.40, end: 0.58, energy: 0.94, intensity: 0.92, stability: 0.58, hook: 0.88, tempoRps: 2.0 },
        { key: "break",  start: 0.58, end: 0.66, energy: 0.20, intensity: 0.18, stability: 0.94, hook: 0.46, tempoRps: 0.8 },
        { key: "build",  start: 0.66, end: 0.76, energy: 0.80, intensity: 0.80, stability: 0.62, hook: 0.78, tempoRps: 1.8 },
        { key: "peak",   start: 0.76, end: 0.95, energy: 1.00, intensity: 0.99, stability: 0.50, hook: 0.95, tempoRps: 2.2 },
        { key: "outro",  start: 0.95, end: 1.01, energy: 0.54, intensity: 0.48, stability: 0.86, hook: 0.46, tempoRps: 1.0 },
    ],
  };

  // LA DRAMATURGIA DE GOA ES LA DE LA PSY (2026-10-21, el usuario: «la dramaturgia no se corresponde con el
  // género»). Medido en su psy grabada (2:17): el pulso entero desde el segundo 0, dos CORTES de un compás
  // (21 s y 48 s), un breakdown de ~20 s con el bombo fuera y subida en su segunda mitad, el drop a 1:58 y
  // otro corte corto antes de seguir. La curva de antes subía por rampas (groove 0,56 → build 0,70 → 0,84)
  // y bajaba a un break tibio de 24 compases a 0,42: una banda que crece, no un set de psy. Aquí el
  // contraste es binario: lleno desde la intro, break HONDO y corto, subida, drop, corte y segundo drop.
  // Knob: window.GOA_FORMA_PSY = false (vuelve al break largo que sube del 10-20).
  const ARCO_PSY_DE_GOA = [
    { key: "intro",  start: 0.00, end: 0.07, energy: 0.60, intensity: 0.40, stability: 0.90, hook: 0.34, tempoRps: 1.0 },
    { key: "groove", start: 0.07, end: 0.30, energy: 0.74, intensity: 0.62, stability: 0.80, hook: 0.56, tempoRps: 1.3 },
    { key: "build",  start: 0.30, end: 0.40, energy: 0.86, intensity: 0.80, stability: 0.64, hook: 0.74, tempoRps: 1.7 },
    { key: "break",  start: 0.40, end: 0.50, energy: 0.24, intensity: 0.36, stability: 0.92, hook: 0.50, tempoRps: 0.9 }, // BREAKDOWN hondo (bombo fuera)
    { key: "build",  start: 0.50, end: 0.58, energy: 0.80, intensity: 0.84, stability: 0.60, hook: 0.78, tempoRps: 1.9 }, // la subida
    { key: "peak",   start: 0.58, end: 0.78, energy: 0.97, intensity: 0.96, stability: 0.54, hook: 0.92, tempoRps: 2.1 }, // DROP
    { key: "break",  start: 0.78, end: 0.82, energy: 0.26, intensity: 0.40, stability: 0.90, hook: 0.52, tempoRps: 1.0 }, // corte corto
    { key: "peak",   start: 0.82, end: 0.94, energy: 0.97, intensity: 0.96, stability: 0.54, hook: 0.92, tempoRps: 2.1 }, // segundo drop
    { key: "outro",  start: 0.94, end: 1.01, energy: 0.55, intensity: 0.46, stability: 0.86, hook: 0.46, tempoRps: 1.0 },
  ];
  function getAutoComposerMacroPhaseProfile(songForm = state.autoComposerSongForm) {
    const form = AUTO_COMPOSER_VALID_SONG_FORM_IDS.has(songForm) ? songForm : "auto";
    let profile = AUTO_DJ_MACRO_PHASE_TEMPLATE.map((phase) => ({ ...phase }));

    // ARCO con BREAKDOWN→DROP para géneros DUROS (hardtechno/industrial/gabber/hardcore/dark):
    // el template base es una RAMPA SUAVE intro→peak SIN caída → el tema se siente un loop plano
    // ("siempre la misma canción"). Estos géneros viven del momento BREAKDOWN (cae a atmósfera/
    // tensión, fuera el kick) → DROP (el kick SLAM de vuelta). Insertamos una fase key:'break'
    // (arrangement-macro-rewrite la convierte en STRIP = quita capas) antes de un peak con
    // key:'peak' (= DENSIFY = el drop). El contraste energético 0.24→0.97 da el viaje. Como el
    // loop es ~32 bars, este arco se REPITE cada vuelta = sensación de set de DJ (breakdown/drop
    // recurrente).
    const _hardGenre = String(state.autoComposerGenre || "").toLowerCase();
    if (/^(hardtechno|industrial|gabber|hardcore|dark)$/.test(_hardGenre)) {
      // EL PICO, LO MÁS LARGO (2026-11-14, el usuario: «mira los peak»). Medido con el arnés (3 canciones × 5 géneros): el
      // build ocupaba el 32 % de la canción y el pico el 20 % — gabber 56-64 compases de subida y 32-40 de pico, hardcore 48-56
      // frente a 24-32 —, y como el build va antes del break y no del drop, esos 50 compases eran un segundo groove. Ahora
      // build 18 % y pico 35 %: la subida sube y el pico es donde se queda la canción.
      // Y EL ORDEN DE UN SET (mismo día): iba build → break → pico, así que la subida desembocaba en el break —un bajón—
      // y no en el drop: sonaba a un segundo groove largo. Ahora breakdown → subida → drop, el orden de la pista: el break
      // vacía, la subida carga desde el vacío y el drop cae. El riser, el corte antes del drop, el barrido de graves de la
      // subida (dj-palancas) y la carta del build (baraja-de-builds) ya miraban «el compás antes del pico»: ahora lo es.
      profile = [
        { key: "intro",  start: 0.00, end: 0.12, energy: 0.34, intensity: 0.30, stability: 0.90, hook: 0.30, tempoRps: 0.8 },
        { key: "groove", start: 0.12, end: 0.32, energy: 0.54, intensity: 0.52, stability: 0.82, hook: 0.48, tempoRps: 1.1 },
        { key: "break",  start: 0.32, end: 0.40, energy: 0.24, intensity: 0.22, stability: 0.90, hook: 0.40, tempoRps: 0.9 }, // BREAKDOWN
        { key: "build",  start: 0.40, end: 0.50, energy: 0.70, intensity: 0.68, stability: 0.72, hook: 0.62, tempoRps: 1.4 },
        { key: "build",  start: 0.50, end: 0.58, energy: 0.84, intensity: 0.82, stability: 0.64, hook: 0.74, tempoRps: 1.7 },
        { key: "peak",   start: 0.58, end: 0.93, energy: 0.97, intensity: 0.95, stability: 0.56, hook: 0.90, tempoRps: 2.0 }, // DROP
        { key: "outro",  start: 0.93, end: 1.01, energy: 0.55, intensity: 0.48, stability: 0.86, hook: 0.46, tempoRps: 1.0 },
      ];
      // EL HARD TECHNO MACHACA DESDE EL PRIMER COMPÁS (2026-11-22, el usuario: «la intro, el groove y el peak son muy
      // flojos»). Medido en dos canciones enteras (hipnótico y schranz, semilla 7): la batería de la intro 4,4 dB bajo el
      // pico y la música de la intro 9,5 dB; el groove, 4 dB de música bajo el pico. Con energía 0,34 y 0,54 la mezcla los
      // ponía en sus escalones «flojo» y «normal». En una pista de hard techno la intro de DJ es el bombo ENTERO y el groove
      // ya empuja: el contraste lo dan las capas que entran (plan de capas) y el break, no tocar más flojo. Solo hardtechno:
      // gabber, hardcore, industrial y dark tienen su propia dramaturgia.
      if (_hardGenre === "hardtechno") {
        profile[0] = { ...profile[0], energy: 0.62, intensity: 0.58 };
        profile[1] = { ...profile[1], energy: 0.78, intensity: 0.76 };
      }
    }
    // ARCO BUILD→BREAKDOWN→DROP para PSY/TRANCE (goa/psytrance/trance/acid): su identidad
    // ES el viaje — build largo → BREAKDOWN atmosférico (el kick FUERA, solo pads/acid) →
    // DROP eufórico (todo SLAM de vuelta). Con la plantilla base el "break" solo bajaba a
    // 0.5 (bajón tibio, sin caída real) → "no llega a nada": un loop que nunca rompe ni
    // suelta el drop. Igual que el arco duro pero con build más largo y breakdown más HONDO
    // (energy 0.22, el momento psicodélico) manteniendo la intensidad melódica (el acid/lead
    // sigue cantando el break — ver run-bar isPsyTranceLeadGenre). break→STRIP (quita kick/
    // capas), peak→DENSIFY (el drop). El loop ~32 bars lo REPITE = set de DJ con drop
    // recurrente.
    const _psyGenre = String(state.autoComposerGenre || "").toLowerCase();
    if (/^(goa|psytrance|trance|acid)$/.test(_psyGenre)) {
      profile = [
        { key: "intro",  start: 0.00, end: 0.12, energy: 0.36, intensity: 0.32, stability: 0.90, hook: 0.34, tempoRps: 0.9 },
        { key: "groove", start: 0.12, end: 0.30, energy: 0.56, intensity: 0.54, stability: 0.80, hook: 0.52, tempoRps: 1.2 },
        { key: "build",  start: 0.30, end: 0.46, energy: 0.70, intensity: 0.68, stability: 0.70, hook: 0.64, tempoRps: 1.5 },
        { key: "build",  start: 0.46, end: 0.58, energy: 0.84, intensity: 0.82, stability: 0.62, hook: 0.76, tempoRps: 1.8 },
        { key: "break",  start: 0.58, end: 0.70, energy: 0.22, intensity: 0.30, stability: 0.92, hook: 0.52, tempoRps: 0.9 }, // BREAKDOWN (kick fuera)
        { key: "peak",   start: 0.70, end: 0.92, energy: 0.97, intensity: 0.96, stability: 0.54, hook: 0.92, tempoRps: 2.1 }, // DROP eufórico
        { key: "outro",  start: 0.92, end: 1.01, energy: 0.52, intensity: 0.46, stability: 0.86, hook: 0.46, tempoRps: 1.0 },
      ];
      // EL BREAK DE GOA ES EL VIAJE (2026-10-20, usuario con un psy grabado: «tiene un break y un
      // subidón y de todo»). Medido en la grabación: break de ~32 compases (52 s) frente a los 14 del
      // arco psy, con los agudos enteros y subiendo en su segunda mitad. Goa se lo cobra al build,
      // que en el psy de verdad es corto porque la tensión la construye el propio break. El filtro
      // que sube y el hueco antes del drop: section-filter-sweep y pieza-del-drop, mismo knob.
      // La dramaturgia de la psy (ARCO_PSY_DE_GOA, arriba). Knob: window.GOA_FORMA_PSY = false.
      if (_psyGenre === "goa" && window.GOA_BREAK_QUE_SUBE !== false && window.GOA_FORMA_PSY !== false) {
        profile = ARCO_PSY_DE_GOA.map((tramo) => Object.assign({}, tramo));
      } else if (_psyGenre === "goa" && window.GOA_BREAK_QUE_SUBE !== false) {
        profile = [
          { key: "intro",  start: 0.00, end: 0.10, energy: 0.36, intensity: 0.32, stability: 0.90, hook: 0.34, tempoRps: 0.9 },
          { key: "groove", start: 0.10, end: 0.26, energy: 0.56, intensity: 0.54, stability: 0.80, hook: 0.52, tempoRps: 1.2 },
          { key: "build",  start: 0.26, end: 0.36, energy: 0.70, intensity: 0.68, stability: 0.70, hook: 0.64, tempoRps: 1.5 },
          { key: "build",  start: 0.36, end: 0.46, energy: 0.84, intensity: 0.82, stability: 0.62, hook: 0.76, tempoRps: 1.8 },
          { key: "break",  start: 0.46, end: 0.72, energy: 0.42, intensity: 0.44, stability: 0.90, hook: 0.56, tempoRps: 1.0 },
          { key: "peak",   start: 0.72, end: 0.93, energy: 0.97, intensity: 0.96, stability: 0.54, hook: 0.92, tempoRps: 2.1 },
          { key: "outro",  start: 0.93, end: 1.01, energy: 0.52, intensity: 0.46, stability: 0.86, hook: 0.46, tempoRps: 1.0 },
        ];
      }
    }
    // ARCO con DOBLE DROP para EDM de pista (drumandbass/dubstep/breakbeat/edm): viven del
    // DROP igual que el psy, pero seguían en la plantilla base (break tibio a 0.5, sin caída
    // → "no llega a nada"). Estructura de club: build → breakdown corto → DROP (a mitad del
    // tema) → 2º build → 2º drop. El breakdown es algo MENOS hondo y MÁS corto que en psy
    // (estos géneros vuelven antes al beat). break→STRIP, peak→DENSIFY. Opt-out:
    // EDM_DROP_ARC (inlineado el 2026-10-16: siempre activo) = false.
    const _edmDropGenre = String(state.autoComposerGenre || "").toLowerCase();
    if (/^(drumandbass|dubstep|breakbeat|edm)$/.test(_edmDropGenre)
          || _edmDropGenre === "jungle") {   // jungle (10-11): el hermano de dnb, sin arco de drop
      profile = [
        { key: "intro",  start: 0.00, end: 0.12, energy: 0.34, intensity: 0.32, stability: 0.88, hook: 0.34, tempoRps: 0.9 },
        { key: "groove", start: 0.12, end: 0.30, energy: 0.58, intensity: 0.56, stability: 0.78, hook: 0.54, tempoRps: 1.2 },
        { key: "build",  start: 0.30, end: 0.44, energy: 0.74, intensity: 0.72, stability: 0.66, hook: 0.66, tempoRps: 1.6 },
        { key: "break",  start: 0.44, end: 0.56, energy: 0.26, intensity: 0.30, stability: 0.90, hook: 0.46, tempoRps: 0.9 }, // breakdown 8→12 compases (09-09)
        { key: "peak",   start: 0.56, end: 0.76, energy: 0.97, intensity: 0.95, stability: 0.54, hook: 0.92, tempoRps: 2.1 }, // DROP 1
        { key: "build",  start: 0.76, end: 0.84, energy: 0.72, intensity: 0.70, stability: 0.66, hook: 0.64, tempoRps: 1.6 }, // 2º build
        { key: "peak",   start: 0.84, end: 0.96, energy: 0.96, intensity: 0.94, stability: 0.56, hook: 0.90, tempoRps: 2.0 }, // DROP 2
        { key: "outro",  start: 0.96, end: 1.01, energy: 0.50, intensity: 0.44, stability: 0.86, hook: 0.42, tempoRps: 1.0 },
      ];
    }
    // ARCO PEAK-TIME para TECHNO: NO es el drop eufórico del psy/EDM — su drama es
    // HIPNÓTICO. Groove largo y machacón → breakdown filtrado (el kick FUERA, tensión) → el
    // kick vuelve RELENTLESS en el peak. Un solo breakdown→peak (no doble drop), hook BAJO
    // (techno no va de melodía-gancho) y stability ALTA en el pico (constante/implacable, no
    // olas eufóricas). Antes usaba la plantilla base (break tibio 0.5, stability 0.96 = loop
    // plano). break→STRIP, peak→DENSIFY.
    const _technoArcGenre = String(state.autoComposerGenre || "").toLowerCase();
    if (_technoArcGenre === "techno") {
      profile = [
        { key: "intro",  start: 0.00, end: 0.14, energy: 0.40, intensity: 0.36, stability: 0.92, hook: 0.30, tempoRps: 0.9 },
        { key: "groove", start: 0.14, end: 0.40, energy: 0.62, intensity: 0.58, stability: 0.84, hook: 0.46, tempoRps: 1.2 }, // groove hipnótico LARGO
        { key: "build",  start: 0.40, end: 0.54, energy: 0.76, intensity: 0.72, stability: 0.72, hook: 0.56, tempoRps: 1.5 },
        { key: "break",  start: 0.54, end: 0.68, energy: 0.28, intensity: 0.34, stability: 0.88, hook: 0.40, tempoRps: 0.9 }, // breakdown filtrado (kick fuera) — 10→13 compases (09-09)
        { key: "peak",   start: 0.68, end: 0.90, energy: 0.96, intensity: 0.92, stability: 0.62, hook: 0.70, tempoRps: 2.0 }, // peak-time: kick implacable de vuelta
        { key: "outro",  start: 0.90, end: 1.01, energy: 0.52, intensity: 0.46, stability: 0.90, hook: 0.38, tempoRps: 1.0 },
      ];
    }
    // ARCO de CLUB CÁLIDO para la familia GROOVE (house/deephouse/techhouse): NO es el drop
    // de festival ni el peak-time de techno — house es PACIENTE y continuo. Groove largo →
    // breakdown FILTRADO (se va el kick pero quedan acordes/vocal: cálido, no vacío) → LIFT
    // de vuelta al groove (no slam). break más alto (0.40) y peak más bajo (0.90) que en
    // drop/psy, stability ALTA (groovy/constante). Antes plano en la plantilla base. break→
    // STRIP, peak→DENSIFY.
    const _houseArcGenre = String(state.autoComposerGenre || "").toLowerCase();
    if (/^(house|deephouse|techhouse)$/.test(_houseArcGenre)) {
      profile = [
        { key: "intro",  start: 0.00, end: 0.14, energy: 0.42, intensity: 0.40, stability: 0.92, hook: 0.40, tempoRps: 0.9 },
        { key: "groove", start: 0.14, end: 0.40, energy: 0.66, intensity: 0.62, stability: 0.86, hook: 0.54, tempoRps: 1.2 }, // groove paciente LARGO
        { key: "build",  start: 0.40, end: 0.50, energy: 0.78, intensity: 0.74, stability: 0.74, hook: 0.62, tempoRps: 1.5 },
        { key: "break",  start: 0.50, end: 0.66, energy: 0.40, intensity: 0.44, stability: 0.90, hook: 0.52, tempoRps: 1.0 }, // breakdown filtrado CÁLIDO — 10→15 compases (09-09: un club real deja un minuto)
        { key: "peak",   start: 0.66, end: 0.88, energy: 0.90, intensity: 0.86, stability: 0.70, hook: 0.80, tempoRps: 1.8 }, // lift de vuelta al groove
        { key: "outro",  start: 0.88, end: 1.01, energy: 0.52, intensity: 0.46, stability: 0.92, hook: 0.40, tempoRps: 1.0 },
      ];
      // DOS DROPS (2026-09-08, director): con la forma 'deep-house-journey' (la mitad de las
      // canciones de la familia, alternando por contador) el viaje tiene segundo pico: drop,
      // segundo build corto y drop final más grande, donde el plan de canción coloca la subida
      // de tono. Misma silueta que el arco EDM de dos picos, con las energías del house.
      if (form === "deep-house-journey") {
        profile = [
          { key: "intro",  start: 0.00, end: 0.12, energy: 0.38, intensity: 0.34, stability: 0.90, hook: 0.34, tempoRps: 0.9 },
          { key: "groove", start: 0.12, end: 0.30, energy: 0.58, intensity: 0.56, stability: 0.80, hook: 0.54, tempoRps: 1.2 },
          { key: "build",  start: 0.30, end: 0.42, energy: 0.72, intensity: 0.70, stability: 0.68, hook: 0.64, tempoRps: 1.5 },
          { key: "break",  start: 0.42, end: 0.50, energy: 0.30, intensity: 0.32, stability: 0.90, hook: 0.48, tempoRps: 0.9 },
          { key: "peak",   start: 0.50, end: 0.70, energy: 0.92, intensity: 0.90, stability: 0.58, hook: 0.86, tempoRps: 1.9 },
          { key: "build",  start: 0.70, end: 0.78, energy: 0.70, intensity: 0.68, stability: 0.68, hook: 0.62, tempoRps: 1.5 },
          { key: "peak",   start: 0.78, end: 0.92, energy: 0.96, intensity: 0.94, stability: 0.56, hook: 0.90, tempoRps: 2.0 },
          { key: "outro",  start: 0.92, end: 1.01, energy: 0.50, intensity: 0.44, stability: 0.86, hook: 0.42, tempoRps: 1.0 },
        ];
      }
    }
    // EL HOUSE APOTEÓSICO (2026-10-11, el usuario escuchando: «momentos apoteósicos, más dinámica, con
    // momentos más frenéticos… sin romper el house»). El arco cálido de arriba es paciente A PROPÓSITO
    // (break 0,40, pico 0,90) y la forma deep-house-journey lo recorta ×0,85: bien para deep/soulful,
    // pero las caras épicas y la frenética no llegaban nunca a un clímax. La cara lo pide con
    // `arco: 'apoteosico'`. Sigue siendo house: tras el primer drop VUELVE EL GROOVE (no el segundo
    // build-drop de EDM), el breakdown es filtrado y el bombo nunca cambia de rejilla. Lo que crece es
    // el contraste: breakdown hondo, build frenético (tempoRps alto = más movimiento por compás) y un
    // drop final más alto que el primero. Knob: window.HOUSE_APOTEOSICO = false.
    const recetaDelArco = (typeof window.getActiveSongRecipe === "function") ? window.getActiveSongRecipe() : null;
    const arcoApoteosico = window.HOUSE_APOTEOSICO !== false && _houseArcGenre === "house"
      && recetaDelArco && recetaDelArco.arco === "apoteosico"
      && (!recetaDelArco.genre || String(recetaDelArco.genre).toLowerCase() === "house");
    if (arcoApoteosico) {
      profile = [
        { key: "intro",  start: 0.00, end: 0.10, energy: 0.42, intensity: 0.40, stability: 0.90, hook: 0.40, tempoRps: 0.9 },
        { key: "groove", start: 0.10, end: 0.28, energy: 0.66, intensity: 0.64, stability: 0.80, hook: 0.56, tempoRps: 1.3 },
        { key: "build",  start: 0.28, end: 0.38, energy: 0.74, intensity: 0.72, stability: 0.64, hook: 0.68, tempoRps: 1.8 },
        { key: "break",  start: 0.38, end: 0.48, energy: 0.26, intensity: 0.30, stability: 0.92, hook: 0.56, tempoRps: 0.9 }, // breakdown hondo y filtrado
        { key: "peak",   start: 0.48, end: 0.64, energy: 0.96, intensity: 0.94, stability: 0.56, hook: 0.90, tempoRps: 2.1 }, // primer drop
        { key: "groove", start: 0.64, end: 0.72, energy: 0.70, intensity: 0.68, stability: 0.76, hook: 0.58, tempoRps: 1.4 }, // vuelve el groove: house, no EDM
        { key: "build",  start: 0.72, end: 0.80, energy: 0.78, intensity: 0.76, stability: 0.54, hook: 0.72, tempoRps: 2.2 }, // build frenético (energía por debajo del drop: las caras épicas multiplican ×1,1-1,2 y el techo es 0,97)
        { key: "peak",   start: 0.80, end: 0.95, energy: 0.97, intensity: 0.97, stability: 0.48, hook: 0.96, tempoRps: 2.4 }, // la apoteosis
        { key: "outro",  start: 0.95, end: 1.01, energy: 0.52, intensity: 0.46, stability: 0.88, hook: 0.42, tempoRps: 1.0 },
      ];
    }
    // Taqsim: desarrollo melódico CONTINUO sobre drone. Empieza libre/suave, crece
    // de forma monótona en densidad/registro hacia un clímax tardío y resuelve.
    // Sin 'break' fuerte (el taqsim no rompe; respira sin caer). Gateado por forma.
    if (form === "arabic-journey") {
      profile = [
        { key: "intro",  start: 0.0,  end: 0.18, energy: 0.30, intensity: 0.26, stability: 0.92, hook: 0.30, tempoRps: 0.7 },
        { key: "groove", start: 0.18, end: 0.40, energy: 0.46, intensity: 0.44, stability: 0.84, hook: 0.46, tempoRps: 1.0 },
        { key: "build",  start: 0.40, end: 0.62, energy: 0.62, intensity: 0.60, stability: 0.74, hook: 0.60, tempoRps: 1.3 },
        { key: "build",  start: 0.62, end: 0.80, energy: 0.76, intensity: 0.74, stability: 0.66, hook: 0.72, tempoRps: 1.6 },
        { key: "peak",   start: 0.80, end: 0.94, energy: 0.92, intensity: 0.90, stability: 0.58, hook: 0.86, tempoRps: 1.9 },
        { key: "outro",  start: 0.94, end: 1.01, energy: 0.50, intensity: 0.44, stability: 0.88, hook: 0.48, tempoRps: 1.0 },
      ];
      profile = conBreakDeTaqsim(profile);
    }
    // Silueta declarada en PERFILES_DE_FORMA (arriba): tres dramaturgias que no son la de
    // siempre. Como son DATOS, viven fuera de esta función — que ya iba camino de las 263
    // líneas y el guardián de tamaño avisó con razón.
    if (PERFILES_DE_FORMA[form]) profile = PERFILES_DE_FORMA[form].map((fase) => ({ ...fase }));
    // LA SILUETA LA COMPONE LA PARTITURA (2026-10-05, techno y minimal): el arco fijo de arriba no miraba la
    // forma elegida —'warmup-set' y 'techno-peak-time' daban la misma secuencia—. Ver partitura-unica.js.
    const siluetaDeLaPartitura = (window.PartituraUnica && typeof window.PartituraUnica.formaPara === 'function')
      ? window.PartituraUnica.formaPara(state.autoComposerGenre, profile) : null;   // el arco de hoy: el resto del club parte de él (2026-10-12)
    if (siluetaDeLaPartitura) profile = siluetaDeLaPartitura;

    // El arco apoteósico NO pasa por el recorte ×0,85 del viaje: es justo lo que lo aplanaba.
    // …NI LA CARA ÉPICA (2026-10-11, revisión de electrónicos): la rotación de formas le da deep-house-journey o
    // warmup-set a caras que se declaran épicas (trance anthem/uplifting/hands-up 1 de cada 3, techno melodica,
    // fusión outrun/rave-melódico/cine): el recorte las dejaba sin clímax. Knob: window.EPICA_SIN_RECORTE = false.
    const caraEpica = window.EPICA_SIN_RECORTE !== false && recetaDelArco && recetaDelArco.intencion === "epica";
    if (!arcoApoteosico && !caraEpica && (form === "warmup-set" || form === "deep-house-journey" || form === "lofi-tape")) {
      profile.forEach((phase) => {
        phase.energy = clamp(phase.energy * 0.85, 0.2, 0.9);
        phase.intensity = clamp(phase.intensity * 0.82, 0.2, 0.9);
        phase.stability = clamp(Math.max(phase.stability, 0.72), 0.35, 0.96);
        phase.tempoRps = clamp(phase.tempoRps * 0.78, 0.4, 2.4);
      });
    } else if (form === "prime-time-set" || form === "festival-edm" || form === "techno-peak-time" || form === "dnb-roller") {
      profile.forEach((phase) => {
        phase.energy = clamp(phase.energy * 1.08, 0.2, 0.96);
        phase.intensity = clamp(phase.intensity * 1.1, 0.2, 0.96);
        phase.stability = clamp(phase.stability * 0.94, 0.35, 0.96);
        phase.tempoRps = clamp(phase.tempoRps * 1.14, 0.4, 3.2);
      });
    }

    // Capa de carácter energético por género (sobre la modulación por forma).
    {
      const genreKey = String(state.autoComposerGenre || "").toLowerCase();
      const genreEnergy = GENRE_ENERGY_PROFILES[genreKey];
      if (genreEnergy) {
        profile.forEach((phase) => {
          phase.energy = clamp(phase.energy * genreEnergy.energy, 0.15, 0.97);
          phase.intensity = clamp(phase.intensity * genreEnergy.intensity, 0.15, 0.97);
          phase.tempoRps = clamp(phase.tempoRps * genreEnergy.tempo, 0.4, 3.4);
          phase.stability = clamp(phase.stability * genreEnergy.stability, 0.35, 0.97);
        });
      }
    }
    // Capa de SUB-ESTILO por canción (receta del reroll): sesgo de energía/
    // intensidad SOBRE el carácter del género — una balada de rock empuja menos
    // que un driving aunque ambos sean rock. Se elige por canción en
    // reroll-song-variation.js; sin receta activa es no-op.
    const songRecipe = (typeof window.getActiveSongRecipe === 'function') ? window.getActiveSongRecipe() : null;
    if (songRecipe && (Number.isFinite(songRecipe.energy) || Number.isFinite(songRecipe.intensity))) {
      const recipeEnergyMul = Number.isFinite(songRecipe.energy) ? songRecipe.energy : 1;
      const recipeIntensityMul = Number.isFinite(songRecipe.intensity) ? songRecipe.intensity : recipeEnergyMul;
      // ── LA ENERGÍA DE RECETA ES UN SESGO DE CURVA, NO UNA PALANCA DE INTENSIDAD ──
      // (2026-08-31, frente A2 del plan artístico — LEER ANTES DE "ARREGLAR" ESTE CLAMP.)
      //   Las fases `peak` de casi todos los géneros NACEN ya con energy 0.97, que es
      // exactamente este techo. O sea que en el pico —justo donde importa— CUALQUIER receta
      // con multiplicador >= 1 acaba en el mismo 0.97: hardstyle (x1.32), rave (x1.28) y
      // big-room (x1.20) son indistinguibles ahí. El excedente no se recorta: se PIERDE.
      //   Es tentador subir el techo. NO SIRVE: de 0.97 a 1.0 hay un 3 % de margen, que es
      // inaudible, y por encima de 1 la curva deja de ser una fracción y hay 78 consumidores
      // de phase.energy que la leen como tal. El clamp no es el sitio.
      //   Lo que SÍ se oye —probado el mismo día en dos sitios— es que la capa lea la receta
      // DIRECTAMENTE y cambie su DENSIDAD, no su volumen: el redoble de la firma de edm mira
      // `intencion === 'visceral'` para rematar en fusa, y el pulso de octavas de synthwave
      // se enciende con `energy >= 1`. Esa es la vía para el frenesí; esta multiplicación
      // solo sesga la FORMA de la curva (qué fase pesa más que cuál), que es para lo que se
      // escribió.
      profile.forEach((phase) => {
        phase.energy = clamp(phase.energy * recipeEnergyMul, 0.15, 0.97);
        phase.intensity = clamp(phase.intensity * recipeIntensityMul, 0.15, 0.97);
      });
    }
    // MODO SUEÑO (ingravidez para dormir): APLANA toda la curva. Ingravidez normal
    // busca "viaje épico" (valle→clímax); para dormir queremos lo contrario: energía/
    // intensidad bajas y CASI constantes, estabilidad alta y sin tirones de tempo, de
    // modo que no haya swells que saquen del duermevela. Pisa género y receta.
    if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) {
      profile.forEach((phase) => {
        phase.energy = clamp(Math.min(phase.energy, 0.34), 0.15, 0.38);
        phase.intensity = clamp(Math.min(phase.intensity, 0.32), 0.15, 0.36);
        phase.stability = 0.97;
        phase.tempoRps = clamp(Math.min(phase.tempoRps, 0.85), 0.4, 0.85);
        if (Number.isFinite(phase.hook)) phase.hook = Math.min(phase.hook, 0.4);
      });
    }
    // FORMA POR SECCIONES (2026-09-11): las fronteras de fase salen de la línea de secciones de la
    // canción (plan del género en frases, o el arco propio cuadrado a 4); la energía, de aquí arriba.
    const perfilDelGenero = String(window.state?.autoComposerGenre || '').toLowerCase() === 'trance' ? formaDelViaje(profile) : profile;
    const porSecciones = window.FormaPorSecciones && window.FormaPorSecciones.fasesResueltas(perfilDelGenero);
    return porSecciones || perfilDelGenero;
  }

  // EL VIAJE DEL TRANCE (2026-11-02, «que sea hipnótica de verdad»). Con el reparto del festival, 56 compases de subida para 16 de pico:
  // se sube sin llegar. Aquí se entra despacio, el motor rueda, el gran break flota casi un minuto, una rampa corta y la llegada es lo
  // más largo de la canción. Va aquí, en el origen: las secciones del arreglo salen de este perfil y cambian con él (check:forma).
  const FORMA_DEL_VIAJE = [['intro', 0, 0.1], ['groove', 0.1, 0.3], ['build', 0.3, 0.4], ['break', 0.4, 0.56], ['build', 0.56, 0.62], ['peak', 0.62, 0.92], ['outro', 0.92, 1]];
  // EL VIAJE NO ES SIEMPRE EL MISMO VIAJE (2026-11-17, el usuario: «que Ravero siempre suene original, fresco y sorprendente»).
  // Medido en cinco canciones de trance: las cinco con la misma forma compás a compás (intro 16 → groove 40 → subida 24 →
  // break 24 → subida 16 → pico 56 → final 16). Cambian las notas y los timbres, pero todo llega en el mismo momento.
  // Cuatro viajes con la misma idea del 11-02 (break que flota, rampa corta, la llegada es lo más largo), uno por canción;
  // los cuatro salen en cada tanda de cuatro canciones y cada tanda empieza por uno distinto:
  //   el de siempre · el motor largo (el groove rueda hasta el break, sin subida previa) · dos llegadas (una primera
  //   llegada corta antes del gran break) · break corto y llegada más larga.
  const VIAJES_DEL_TRANCE = [
    FORMA_DEL_VIAJE,
    [['intro', 0, 0.08], ['groove', 0.08, 0.36], ['break', 0.36, 0.52], ['build', 0.52, 0.6], ['peak', 0.6, 0.92], ['outro', 0.92, 1]],
    [['intro', 0, 0.08], ['groove', 0.08, 0.24], ['build', 0.24, 0.3], ['peak', 0.3, 0.44], ['break', 0.44, 0.6], ['build', 0.6, 0.66], ['peak', 0.66, 0.92], ['outro', 0.92, 1]],
    [['intro', 0, 0.1], ['groove', 0.1, 0.32], ['build', 0.32, 0.44], ['break', 0.44, 0.54], ['build', 0.54, 0.6], ['peak', 0.6, 0.93], ['outro', 0.93, 1]],
  ];
  function viajeDeLaCancion() {
    const cancion = Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    const tanda = Math.floor(cancion / VIAJES_DEL_TRANCE.length);
    return VIAJES_DEL_TRANCE[(cancion + ((Math.imul(tanda + 1, 2654435761) >>> 0) >>> 9)) % VIAJES_DEL_TRANCE.length];
  }
  function formaDelViaje(fases) {
    if (!Array.isArray(fases)) return fases;
    const plantilla = (clave) => fases.find((fase) => fase.key === clave);
    const viaje = viajeDeLaCancion();
    if (!viaje.every(([clave]) => plantilla(clave))) return fases;
    return viaje.map(([clave, start, end]) => ({ ...plantilla(clave), start, end }));
  }

  window.getAutoComposerMacroPhaseProfile = getAutoComposerMacroPhaseProfile;
  // Expuesto para el validador de calidad por género (auditGenreQuality): permite
  // comprobar que la energía/intensidad de cada género está en su banda esperada.
  window.GENRE_ENERGY_PROFILES = GENRE_ENERGY_PROFILES;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] getAutoComposerMacroPhaseProfile cargado');
})();
