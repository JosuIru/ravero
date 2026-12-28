/**
 * AUTO-MIGRATED: triggerArrangementTrackStep (Fase 3)
 */
(function() {
  'use strict';

  // PANEO POR ROL: el AutoDJ deja todos los tracks centrados (pan 0) → la mezcla suena
  // estrecha y todo apilado en el centro. Una mezcla pro reparte los roles por el campo
  // estéreo: las ANCLAS al centro (kick, bass/sub, snare, lead solista) y el resto
  // abierto a los lados, con izquierda/derecha equilibradas. Valores SUTILES (≤0.4) para
  // anchura sin descolocar. Determinista por nombre de track. Solo se usa como base
  // cuando el usuario no ha puesto pan manual y el AutoDJ está componiendo.
  function getAutoDjRolePan(trackId) {
    // ANCHO DE LA IMAGEN (2026-09-08, medido con el audit de render: correlación L/R 0,81-0,97
    // en seis géneros, o sea casi MONO; un disco de club ronda 0,3-0,6 y una banda 0,5-0,7).
    // Las anclas (kick, bajo, caja, lead) siguen en el centro; el acompañamiento se abre un
    // 40 % más de lo que dice la tabla de abajo. Knob: ANCHO_ESTEREO_ROLES (def 1,4; 1 = la
    // imagen de siempre). Se acota a ±0,7 para que ninguna pista quede pegada a un lado.
    const anchoRoles = Math.max(0, Math.min(2, Number.isFinite(Number(window.ANCHO_ESTEREO_ROLES)) ? Number(window.ANCHO_ESTEREO_ROLES) : 1.4));
    const panTabla = panPorRol(trackId);
    return Math.max(-0.7, Math.min(0.7, panTabla * anchoRoles));
  }

  function panPorRol(trackId) {
    const t = String(trackId || "").toLowerCase();
    // Anclas centrales (la columna vertebral mono de la mezcla).
    // `bass_synth`/`bass_mid`/`reese` también (2026-09-16 noche, sonda: el bajo de techno salía a +0,30 —un bajo
    // descentrado en club se pierde en mono y tira la imagen a un lado—).
    if (/(kick|^bass|sub|808|snare|reese|\blead\b|vocal|melody)/.test(t)) return 0;
    // Percusión y acompañamiento, repartidos a izquierda/derecha.
    if (/(hihat|hat|hh)/.test(t)) return 0.28;
    if (/(clap|rim)/.test(t)) return -0.24;
    if (/(ride|cymbal|crash|openhat|oh)/.test(t)) return 0.34;
    if (/(tom)/.test(t)) return -0.18;
    if (/(conga|bongo|djembe|shaker|tambour|perc|cowbell|clave|guiro|cabasa)/.test(t)) return -0.32;
    if (/(arp)/.test(t)) return 0.32;
    if (/(rhythm|guitar_rhythm|rhythmguitar)/.test(t)) return -0.36;
    if (/(guitar_lead|guitarlead|guitar)/.test(t)) return 0.30;
    if (/(key|piano|rhodes|wurli)/.test(t)) return 0.22;
    if (/(organ|hammond)/.test(t)) return -0.26;
    if (/(pad|string|choir|atmos)/.test(t)) return -0.16;
    if (/(pluck|stab|chord)/.test(t)) return 0.20;
    // VIENTOS Y METALES (2026-09-09): no estaban en esta tabla y caían al centro con el
    // resto de desconocidos — pero no son desconocidos, son una sección. En ska, salsa,
    // soul y latin el `brass` es voz principal (80-105 notas por canción, medido en los
    // snapshots de 63 géneros) y compartía la columna central con kick, bajo y caja, que es
    // justo donde una mezcla se vuelve mono. La sección de vientos se sienta a un lado, como
    // en cualquier escenario. Los solistas de aliento (flauta, ney) se abren menos: llevan la
    // melodía y la melodía no se descentra del todo.
    if (/(brass|trumpet|trombone|horn|tuba|sax)/.test(t)) return -0.20;
    if (/(flute|ney|winds|whistle|clarinet|oboe|panflute|recorder)/.test(t)) return 0.12;
    return 0; // desconocido → centro (seguro)
  }

  /**
   * Velocity de un paso del patrón, en escala 0-1 venga como venga.
   * ==========================================================================
   * La escala oficial es 0.1-1.5: es la que impone setStepVelocity (audio/step-velocity.js)
   * al clampar, y la que usan band-composer (`kickVelocities[i] || 1.0`), drum-fills,
   * schedule-snare-roll (`0.4 + progress*0.6`) y song-presets (`fill(1)`).
   *
   * FLAMENCO la viola: escribe en 0-127 — `set('bass', …, 96, 80)`, `set('kick', …, 92, 74)`,
   * `set('clap', …, 80, 56)`. Verificado uno por uno que es el ÚNICO: balkan (0.96/0.68),
   * celta (0.92/0.7), reggae (0.82/0.95), órbita y arabic-rhythms (0.95/0.8/0.34) usan el
   * mismo molde `set(...)` pero con valores correctos. Comprobar antes de afirmar el alcance:
   * un grep ingenuo de "números grandes cerca de patternVelocities" da falsos positivos con
   * los índices (`i >= 13`) y con este mismo comentario.
   *
   * Como el valor se usa de MULTIPLICADOR (`velocity * mul * mixVolume`), un 96 no
   * multiplica por 0.76: multiplica por 96. Los triggers clampan (el bajo a 1.3), así que
   * no distorsiona — pero deja TODOS los golpes pegados al techo, que es peor de otra
   * manera: se pierde el contorno dinámico entero. Todo suena al máximo, siempre. Y la
   * velocity además ELIGE la capa del sampler, así que también condena a esos géneros a su
   * capa más fuerte en cada golpe.
   *
   * Se normaliza aquí, en el ÚNICO punto de lectura, en vez de en los cuatro idiomas: así
   * queda cubierto cualquier otro escritor, presente o futuro, sin tener que acordarse.
   * Umbral 1.5: ninguna escala 0-1 legítima lo supera y ninguna 0-127 útil baja de ahí.
   */
  function velocidadDePaso(valor) {
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return 1;
    return numero > 1.5 ? numero / 127 : numero;
  }

  function traceRadioSalida(track, motivo) {
    // MONITOR (2026-10-11): el paso que se cae, con su motivo, a la segunda pantalla.
    if (window.Bitacora && window.Bitacora.activa) window.Bitacora.pasoSale(track, motivo);
    // La traza nació para el panel de radio y por eso se cerraba al render offline. Pero
    // el dato que da (velocity media por pista) es EL que hace falta para juzgar el
    // reparto de la percusión —"unas pistas se oyen mucho más que otras"— y en directo
    // no había forma de sacarlo: dos sondas seguidas midieron cero porque este return
    // las echaba. Knob para abrirla en directo: RADIO_TRACE_EN_DIRECTO (inlineado el 2026-10-16: siempre activo) = true.
    if (!window.__radioTrace) return;
    if (window.__RADIO_RENDER_OFFLINE !== true) return;
    window.__radioTrace.salida = window.__radioTrace.salida || {};
    const k = String(track || '').toLowerCase() + ':' + motivo;
    window.__radioTrace.salida[k] = (window.__radioTrace.salida[k] || 0) + 1;
  }

  window.traceRadioSalida = traceRadioSalida;

  // Géneros donde el bajo sintético toca su línea compuesta en vez de triggerBass (ver
  // bajoSinteticoTocaSuClip). techno y drumandbass decididos de oído el 2026-09-29; el resto el 09-30
  // tras medir que su línea compuesta existe y que la de triggerBass dependía de un dado. Añadir uno
  // = comprobar antes que su pista de bajo tiene notas compuestas (sonda de radio: actual > 0).
  const GENEROS_CON_BAJO_SINTETICO_EN_SU_LINEA = new Set([
    "techno", "drumandbass",
    "hardtechno", "gabber", "hardcore", "industrial", "dubstep", "breakbeat", "edm",
    "trance", "goa", "psytrance",
    // HOUSE Y ACID (2026-10-20, el usuario: «house, trance, acid, psytrance y goa componen como bandas, no como
    // música club»). Medido con sonda en el render de house (cara progressive, banco `sub`): el pedal de tónica
    // se aplicaba 89 veces a la línea compuesta… y sonaba triggerBass con la línea del dado. El bajo que se oía
    // en house no era el compuesto. Con su clip, el bajo de club toca la tónica y bombea con el bombo.
    // Knob: window.CLUB_BAJO_TOCA_SU_CLIP = false (los cuatro vuelven a triggerBass).
    ...(window.CLUB_BAJO_TOCA_SU_CLIP === false ? [] : ["house", "deephouse", "techhouse", "acid"]),
    // ÓRBITA (2026-10-01, oído: "hay composiciones que no suenan"). Sonda de radio: la pista de
    // bajo pedía 281 pasos con nota y sonaban 14 — su bajo rodante compuesto iba a triggerBass,
    // que en radio encuentra la línea vacía. Con su clip: 277 de 277.
    "orbita",
    // HIPHOP (2026-10-01, oído: "no parece un hip hop guapo, le falta algo"). Su bajo compuesto
    // —3 a 5 notas LARGAS cada dos compases— no sonaba: triggerBass se redisparaba en cada
    // semicorchea que la nota tenida cubría (12,3 golpes de sub por compás a fuerza 0,3). Con su
    // clip: 2,6.
    "hiphop",
    // TRAP, DRILL, REGGAETON, AFROBEATS (2026-10-08). Medían el mismo fallo (11,3 · 12,2 · 15,4 · 8,8
    // golpes de sub por compás contra 2-4 notas compuestas) y se dejaron fuera una semana por si su 808
    // era identidad. Con su clip siguen sonando con el preset `sub` (es el instrumento del canal), pero
    // tocando SU línea: 2,3 · 2,2 · 3,8 · 3,5 notas/compás, midi 24-55, 0,15-0,62 s. PENDIENTE OÍR.
    "trap", "drill", "reggaeton", "afrobeats",
    "dark",   // 2026-10-02, "no suena a dark": su bajo es un PEDAL tenido y sonaban 15,9 golpes/compás
    // FUSIÓN (2026-10-25, grabado en directo): las caras con bajo de sinte (reese, sub) no tocaban su línea. Army
    // («el riff de bajo ES la canción», riffDeBajo 'pesado') sonaba a −43 LUFS con el bajo solo, y la otra cara
    // de reese a −32, contra −14 del bajo eléctrico de crossover-rage; el bombo quedaba 12 dB sobre la música. Las
    // caras con bajo real ya iban por el sampler y no cambian.
    "fusion",
    // PALIMPSESTO HARD (2026-11-19, render offline con --solo: el grave a −39,5 dB, 20 dB bajo el bombo, y sordo a la
    // tabla de mezcla, al realce y al fader de su pista). Su bass_synth (infernalbass en modo duro) caía a triggerBass,
    // que sale por el canal `bass`, silenciado en palimpsesto (BassSynthExclusivo). Con su clip toca su línea y su preset.
    "palimpsesto-hard",
    // …Y EL CONTEMPLATIVO (2026-11-19, el usuario: «dale, hazlo»). Su «Peso» sí sonaba (render --solo: −25,8 dB, el bombo
    // −23,3), pero por triggerBass con la línea del dado, no con la que compone su pista (~3,4 notas por compás sobre los
    // acordes). Con su clip toca su línea con el mismo preset `sub`.
    "palimpsesto",
    // AUDITORÍA DEL GRAVE (2026-11-19, tras palimpsesto). Cruzando los géneros con un grave de sinte que suena (sub o reese
    // en su pista) con esta lista, y una sonda en el render offline que cuenta qué disparador lo toca: en estos ocho el
    // grave entero iba por triggerBass —la línea del dado— y la que compone su pista no sonaba nunca (en jungle, 424
    // disparos de sub en 40 s, ~15 por compás; en ambient se perdía el dron que escribe DronDeAmbient). Los niveles se
    // midieron antes y después con --solo y se dejaron donde estaban (instrumentos en mix-target-table).
    "minimal", "jungle", "asiandub", "raggamuffin", "ambient", "chillout", "newage", "ingravidez",
  ]);
  // Órbita vive disfrazada de 'ingravidez' en state.autoComposerGenre (género virtual): sin esta
  // traducción su fila de la tabla sería inalcanzable. Ingravidez y sueño siguen como estaban.
  function generoParaElBajoSintetico(generoDelEstado) {
    const genero = String(generoDelEstado || "").toLowerCase();
    if (genero === "ingravidez" && typeof window.isIngravidezOrbitaMode === "function"
        && window.isIngravidezOrbitaMode()) return "orbita";
    if (genero === "palimpsesto" && window.PalimpsestoCorpus?.modoDuro?.() === true) return "palimpsesto-hard";
    return genero;
  }

  // Puerta del bajo (fracción del valor escrito que suena) por género. 1 = lo escrito;
  // <1 picado; >1 ligado (se solapa con la siguiente, como un dedo que no suelta). La
  // sección 'dub' del reggae sostiene aunque el género pique.
  const GATE_DE_BAJO_POR_GENERO = {
    reggae: 0.62, raggamuffin: 0.62, ska: 0.5, funk: 0.5, funkrock: 0.55, disco: 0.6,
    afrobeats: 0.7, rock: 0.75, hardrock: 0.7, punk: 0.6, metal: 0.65, grunge: 0.8,
    country: 0.7, blues: 0.85, soul: 0.95, pop: 0.9, bossanova: 0.9, salsa: 0.7, latin: 0.75,
    jazz: 1.05, gypsyswing: 0.6,
  };
  function gateDeBajoPorGenero(genero, seccion) {
    const g = String(genero || '').toLowerCase();
    if (/^dub$/.test(String(seccion || '').toLowerCase())) return 1.15;   // el dub sostiene y se hunde
    const v = GATE_DE_BAJO_POR_GENERO[g];
    return Number.isFinite(v) ? v : 1;
  }

  function traceRadioActual(track, velocity) {
    if (window.Bitacora && window.Bitacora.activa) window.Bitacora.pasoSuena(track, velocity);
    // La traza nació para el panel de radio y por eso se cerraba al render offline. Pero
    // el dato que da (velocity media por pista) es EL que hace falta para juzgar el
    // reparto de la percusión —"unas pistas se oyen mucho más que otras"— y en directo
    // no había forma de sacarlo: dos sondas seguidas midieron cero porque este return
    // las echaba. Knob para abrirla en directo: RADIO_TRACE_EN_DIRECTO (inlineado el 2026-10-16: siempre activo) = true.
    if (!window.__radioTrace) return;
    if (window.__RADIO_RENDER_OFFLINE !== true) return;
    const key = String(track || "").toLowerCase();
    const vel = Number(velocity);
    window.__radioTrace.actual = window.__radioTrace.actual || {};
    window.__radioTrace.velSum = window.__radioTrace.velSum || {};
    window.__radioTrace.actual[key] = (window.__radioTrace.actual[key] || 0) + 1;
    if (Number.isFinite(vel)) window.__radioTrace.velSum[key] = (window.__radioTrace.velSum[key] || 0) + vel;
  }

  // CONTROL PARA LA TRAZA ARMÓNICA DEL BAJO (2026-08-29). `bassArmoniaStats` dice qué
  // porcentaje de la línea de bajo cae dentro del acorde vigente (techno 43 %, asiandub
  // 25 %), pero ese número NO significa nada solo: hace falta saber qué da la MISMA métrica
  // en otra voz del mismo motor, en el mismo instante y con el mismo criterio. Si el lead
  // ronda lo mismo, el criterio es estricto y no hay hallazgo; si el lead va muy por encima,
  // el bajo va por libre. Mide todas las voces melódicas, así que sirve de control mutuo.
  // En consola: window.armoniaVocesStats()  ·  (true) reinicia.
  function trazarArmoniaDeVoz(trackLower, midi, step) {
    // En RADIO la CPU es el recurso crítico (por debajo de 1,6× el motor baja el sample
    // rate): la instrumentación de diagnóstico no corre en el render salvo que se pida.
    if (window.__RADIO_RENDER_OFFLINE === true) return;
    if (!Number.isFinite(Number(midi))) return;
    try {
      const pasos = Number(window.STEPS) || 16;
      const bar = Math.max(0, Math.floor((Number(state.playbackStepCounter) || 0) / pasos));
      // BARRIDO DE DESFASE: se compara la nota contra el acorde de bar-2 … bar+2. Si la
      // pista `chords` —que toca el acorde -- sólo acierta el 54 % con el compás actual,
      // la referencia está desplazada; el desfase que la lleve al ~100 % es el offset real
      // entre el compás en que se COMPUSO el clip y aquel en que SUENA.
      const almacen = (window.__armoniaVoces = window.__armoniaVoces || Object.create(null));
      const genero = String(state.autoComposerGenre || "?").toLowerCase();
      const clave = `${genero}·${trackLower}`;
      const fila = (almacen[clave] = almacen[clave] || {
        notas: 0, enAcorde: 0, porDesfase: Object.create(null),
        fuertes: 0, fuertesEnAcorde: 0, debiles: 0, debilesEnAcorde: 0,
        enTonica: 0, enTonicaAcierto: 0, fueraTonica: 0, fueraTonicaAcierto: 0,
      });
      const claseNota = ((Math.round(Number(midi)) % 12) + 12) % 12;
      let huboAlguno = false;
      // EL BARRIDO SOLO CUANDO SE PIDE (2026-08-30). Este bucle llamaba a
      // `getArrangementDiatonicChord` CINCO veces por cada nota melódica — se escribió para
      // una investigación puntual (¿está desfasada la referencia?) y se quedó corriendo
      // siempre, también en el render de RADIO, donde la CPU decide el sample rate: gastarla
      // aquí empuja al motor a bajar de 32 kHz y eso es justo lo que hace que los géneros
      // duros aliaseen. La respuesta ya se obtuvo (el pico está en el desfase 0), así que por
      // defecto se mide SOLO ese.
      const barrido = 0;
      for (let d = -barrido; d <= barrido; d += 1) {
        const acordeD = typeof getArrangementDiatonicChord === "function"
          ? getArrangementDiatonicChord(Math.max(0, bar + d)) : null;
        if (!Array.isArray(acordeD) || !acordeD.length) continue;
        huboAlguno = true;
        const clases = acordeD.map((n) => ((Math.round(n) % 12) + 12) % 12);
        if (clases.indexOf(claseNota) >= 0) fila.porDesfase[d] = (fila.porDesfase[d] || 0) + 1;
        if (d === 0) {
          const dentro = clases.indexOf(claseNota) >= 0;
          if (dentro) fila.enAcorde += 1;
          if ((Number(step) % 4) === 0) { fila.fuertes += 1; if (dentro) fila.fuertesEnAcorde += 1; }
          else { fila.debiles += 1; if (dentro) fila.debilesEnAcorde += 1; }
          // ¿LA VOZ SIGUE LA PROGRESIÓN O ESTÁ PLANTADA EN LA TÓNICA? (2026-08-30). Es la
          // pregunta que decide si el "100 % de clips sobre la tónica pelada" que mide
          // raizDeClipStats llega o no al altavoz. Una voz plantada acierta mucho cuando el
          // acorde es el I —porque su nota ES la tónica— y se hunde en los demás grados. Una
          // voz que sigue la armonía acierta PARECIDO en todos. Separar el acierto por
          // "acorde de tónica" vs "acorde ajeno" lo distingue sin ambigüedad.
          const raizAcorde = clases[0];
          const prRaw = Number(state.autoComposerPhraseRoot);
          const claseTonica = Number.isFinite(prRaw) ? ((Math.round(prRaw) % 12) + 12) % 12 : null;
          if (claseTonica !== null) {
            if (raizAcorde === claseTonica) { fila.enTonica += 1; if (dentro) fila.enTonicaAcierto += 1; }
            else { fila.fueraTonica += 1; if (dentro) fila.fueraTonicaAcierto += 1; }
          }
        }
      }
      if (huboAlguno) fila.notas += 1;
    } catch (e) { window.RedDeFallos?.avisar(e, "una traza jamás puede tumbar el disparo"); }
  }

  // ¿"ESTIRADO"? (2026-08-29, queja recurrente: "hay instrumentos que siguen estirados").
  // Las dos causas de material ya están descartadas —los bancos tienen huecos de 1-3
  // semitonos y las ventanas de registro se corrigieron—, así que queda la tercera: que la
  // nota DURE más de lo que le toca y se solape con la siguiente de su propia voz. Una
  // cuerda pulsada cuyo sonido sigue vivo cuando entra la nota siguiente suena a goma,
  // aunque cada muestra esté perfecta y afinada.
  // Mide, por voz: duración media en PASOS (no en ms: un paso es la unidad musical) y qué
  // porcentaje de notas siguen sonando cuando llega la siguiente.
  // En consola: window.estiradoStats()  ·  (true) reinicia.
  function trazarEstirado(trackLower, tiempoInicio, duracionSeg, stepDur) {
    // En RADIO la CPU es el recurso crítico (por debajo de 1,6× el motor baja el sample
    // rate): la instrumentación de diagnóstico no corre en el render salvo que se pida.
    if (window.__RADIO_RENDER_OFFLINE === true) return;
    const dur = Number(duracionSeg);
    const paso = Number(stepDur);
    const t0 = Number(tiempoInicio);
    if (!(dur > 0) || !(paso > 0) || !Number.isFinite(t0)) return;
    try {
      const almacen = (window.__estirado = window.__estirado || Object.create(null));
      const genero = String(state.autoComposerGenre || "?").toLowerCase();
      const clave = `${genero}·${trackLower}`;
      const fila = (almacen[clave] = almacen[clave] || {
        notas: 0, sumaPasos: 0, solapes: 0, comparadas: 0, sumaSolapePasos: 0, ultima: null,
        maxPasos: 0, largas: 0,
      });
      fila.notas += 1;
      const enPasos = dur / paso;
      fila.sumaPasos += enPasos;
      // Una nota de más de UN COMPÁS (4 pasos) en una voz de fraseo no es legato: es una
      // nota que se quedó abierta. Se cuenta aparte para distinguir "colchón sostenido"
      // (donde es correcto) de "melodía que no cierra".
      if (enPasos > 4) fila.largas += 1;
      if (enPasos > fila.maxPasos) fila.maxPasos = enPasos;
      const anterior = fila.ultima;
      if (anterior && t0 > anterior.t0) {
        fila.comparadas += 1;
        const huecoHastaEsta = t0 - anterior.t0;
        const sobra = anterior.dur - huecoHastaEsta;   // >0 = la anterior seguía sonando
        if (sobra > 0.02) { fila.solapes += 1; fila.sumaSolapePasos += sobra / paso; }
      }
      fila.ultima = { t0, dur };
    } catch (e) { window.RedDeFallos?.avisar(e, "la traza nunca puede tumbar el disparo"); }
  }

  function estiradoStats(reiniciar) {
    const almacen = window.__estirado || {};
    const salida = {};
    for (const [clave, f] of Object.entries(almacen)) {
      if (!f.notas) continue;
      salida[clave] = {
        notas: f.notas,
        'duración media (pasos)': Number((f.sumaPasos / f.notas).toFixed(2)),
        '% que se solapa': f.comparadas ? Number((f.solapes * 100 / f.comparadas).toFixed(1)) : 0,
        'solape medio (pasos)': f.solapes ? Number((f.sumaSolapePasos / f.solapes).toFixed(2)) : 0,
        '% notas > 1 compás': Number((f.largas * 100 / f.notas).toFixed(1)),
        'nota más larga (pasos)': Number(f.maxPasos.toFixed(1)),
      };
    }
    if (reiniciar) window.__estirado = Object.create(null);
    return salida;
  }

  window.estiradoStats = estiradoStats;

  function armoniaVocesStats(reiniciar) {
    const almacen = window.__armoniaVoces || {};
    const salida = {};
    for (const [clave, f] of Object.entries(almacen)) {
      if (!f.notas) continue;
      const porDesfase = {};
      for (const [d, n] of Object.entries(f.porDesfase || {})) porDesfase[d] = Number((n * 100 / f.notas).toFixed(0));
      salida[clave] = {
        notas: f.notas,
        '% en el acorde': Number((f.enAcorde * 100 / f.notas).toFixed(1)),
        '% en pulso FUERTE': f.fuertes ? Number((f.fuertesEnAcorde * 100 / f.fuertes).toFixed(1)) : null,
        '% en pulso débil': f.debiles ? Number((f.debilesEnAcorde * 100 / f.debiles).toFixed(1)) : null,
        'acierto con acorde de TÓNICA': f.enTonica ? Number((f.enTonicaAcierto * 100 / f.enTonica).toFixed(0)) : null,
        'acierto con OTRO acorde': f.fueraTonica ? Number((f.fueraTonicaAcierto * 100 / f.fueraTonica).toFixed(0)) : null,
        'n tónica/otros': `${f.enTonica}/${f.fueraTonica}`,
        '% por desfase de compás': porDesfase,
      };
    }
    if (reiniciar) window.__armoniaVoces = Object.create(null);
    return salida;
  }

  window.armoniaVocesStats = armoniaVocesStats;

  // EL COLCHÓN LIGADO SUENA LIGADO (2026-09-23, oído del usuario sobre trance/acid/dnb: "les falta
  // un cuerpo que una sus articulaciones", "de todo a 100: lo que prometen, pero justicos").
  //
  // Dos dueños tirando al revés: `sostenerElPadEnVezDeReatacar` (acabado-fraseo-y-dinamica.js)
  // funde el pad en notas de hasta 4 compases para que no se reataque cada compás, y aquí
  // `noteSecondsFromSteps` —sin `compasesDeCola`— recortaba TODA nota de pista a un compás (y a
  // 2,2 s como mínimo de techo). Medido a 140 BPM: la nota ligada de 4 compases (6,86 s) sonaba
  // 2,20 s. El ligado no unía nada: dejaba un agujero de casi 5 s hasta el siguiente ataque, y el
  // pad líquido de dnb (2 compases) perdía 1,1 s de cada 3,3. En las grabaciones del arnés, el
  // tiempo con una nota de ≥2 compases por encima del bajo era 0 % en acid y dnb.
  //
  // Solo las pistas de sostén del electrónico, y solo lo que se escribió más largo que un compás:
  // el resto sigue por el camino de siempre. Techno y los duros, fuera: su referente es percusivo
  // y SIN NOTA (techno-sin-acordeon, techno a pedal). Las bandas también, de momento: sus cuerdas
  // son de banco, y una nota de varios compases las mete en bucle — eso hay que oírlo aparte.
  //
  // EL CORTE SIGUE SIENDO SECO: el corte antes del drop y el evento único solo impiden ATAQUES,
  // así que una nota tenida que cruzara la frontera rellenaría el silencio y el drop dejaría de
  // pegar. La nota que llegaría a una sección fuerte acaba medio compás antes (cubre el corte, la
  // doble parada y la voz sola; `getAutoComposerPhaseAtBar` es pura, se puede mirar adelante).
  const PISTAS_DE_SOSTEN_LIGADO = /^(pad|synth_pad|strings|chords|keys|reese|texture)$/;
  // + INGRAVIDEZ (2026-10-01, oído: "algo corta las notas… el colchón sobre todo"). Es el género
  // que más vive del colchón y no estaba: espía del disparo en radio, pad/chords/strings salían con
  // mediana de 2,2-2,7 s y NUNCA más de 3,5 s a 60 BPM, donde un compás son 4 s — el humanizador las
  // dejaba en staccato y las de más de un compás se recortaban a uno. La clave 'ingravidez' cubre
  // también a sueño y órbita (géneros virtuales sobre ella).
  const GENEROS_CON_COLCHON_LIGADO = /^(trance|psytrance|goa|acid|drumandbass|dnb|jungle|liquid|edm|house|deephouse|techhouse|dubstep|breakbeat|synthwave|chillout|lofi|ambient|trap|future|progressive|ingravidez)$/;
  const TECHO_DE_COLCHON_LIGADO_SEG = 12;
  // TENIDAS DE BANDA (2026-10-28, oído en country: "parece que se cortan las notas del violín"). El fiddle de
  // country (fiddle-de-country.js) escribe dobles cuerdas de DOS compases ligadas, y las bandas quedaron fuera
  // del colchón ligado "de momento". Medido en el bounce a 104 BPM: cada doble cuerda sonaba 3,9 s de sus 4,6
  // (techo de un compás de noteSecondsFromSteps + cola) y dejaba 0,7 s de hueco antes de la siguiente — la nota
  // se apaga y vuelve a entrar con su swell en vez de ligar. Aquí, por género, la pista de banda cuyas tenidas
  // escritas se respetan enteras; el resto de la banda sigue como estaba.
  const TENIDAS_DE_BANDA = { country: /^strings$/ };
  function esColchonTenidoDeLaCara(genero) {
    const recetaDelColchon = (window.state || {}).autoComposerSongRecipe;
    return Boolean(recetaDelColchon && recetaDelColchon.colchonSiempre === true && String(recetaDelColchon.genre || '').toLowerCase() === genero);
  }
  function esColchonLigado(trackLower) {
    if (!PISTAS_DE_SOSTEN_LIGADO.test(trackLower)) return false;
    const genero = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    if (TENIDAS_DE_BANDA[genero] && TENIDAS_DE_BANDA[genero].test(trackLower)) return true;
    // + la cara que declara su colchón tenido (2026-12-04, fusión balada-que-crece, `colchonSiempre`): sondeado en el disparo,
    // el acorde de dos compases (4,7 s) salía con 1,5-2,8 s y la cuerda sola de la intro dejaba dos segundos de silencio
    // entre acorde y acorde; con bajo y batería encima no se notaba.
    if (esColchonTenidoDeLaCara(genero)) return true;
    return GENEROS_CON_COLCHON_LIGADO.test(genero);
  }
  function opcionesDeDuracionDelColchon(trackLower, pasosDeNota, pasoAbsoluto, stepDur) {
    const pasosPorCompas = window.STEPS || 16;
    if (pasosDeNota <= pasosPorCompas || !esColchonLigado(trackLower)) return { stepDur };
    let pasosQueSuenan = pasosDeNota;
    const pasoInicial = pasoAbsoluto == null ? NaN : Number(pasoAbsoluto);   // Number(null) sería el compás 0
    if (Number.isFinite(pasoInicial) && typeof window.getAutoComposerPhaseAtBar === 'function') {
      const compasInicial = Math.floor(pasoInicial / pasosPorCompas);
      const compasFinal = Math.floor((pasoInicial + pasosDeNota - 1) / pasosPorCompas);
      for (let compas = compasInicial; compas < compasFinal; compas += 1) {
        const faseAqui = window.getAutoComposerPhaseAtBar(compas);
        const faseSiguiente = window.getAutoComposerPhaseAtBar(compas + 1);
        const claveAqui = faseAqui && faseAqui.key;
        const claveSiguiente = faseSiguiente && faseSiguiente.key;
        if (claveAqui && claveSiguiente && claveAqui !== claveSiguiente && /^(drop|peak)$/.test(String(claveSiguiente))) {
          // Cuánto silencio trae ESTA canción antes del drop lo dice su carta de club (un compás con el
          // vacío, nada si entra de golpe); sin baraja, medio compás cubre todos los gestos de siempre.
          const silencioDeLaCarta = window.BarajaDeSorpresas?.silencioAntesDelDrop?.();
          const pasosDeSilencio = Number.isFinite(silencioDeLaCarta) ? silencioDeLaCarta : pasosPorCompas / 2;
          if (pasosDeSilencio <= 0) break;
          const finAntesDelCorte = (compas + 1) * pasosPorCompas - pasosDeSilencio;
          pasosQueSuenan = Math.max(pasosPorCompas, finAntesDelCorte - pasoInicial);
          break;
        }
      }
    }
    return {
      stepDur,
      compasesDeCola: Math.ceil(pasosQueSuenan / pasosPorCompas),
      techoDuro: Math.min(TECHO_DE_COLCHON_LIGADO_SEG, stepDur * pasosQueSuenan),
    };
  }

  // POR QUÉ CALLA ESTA CAPA SEGÚN LAS CARTAS DE LA CANCIÓN (juntado el 2026-11-19 al pasar del tope de tamaño; los cuatro
  // vetos eran el mismo gesto). Cada módulo decide sobre las notas al escribir el clip (escenas-ab.js) y aquí se repite al
  // sonar, porque hay rutas que escriben antes de las escenas (el solista de banda) o clips que la guarda de audibilidad
  // rellena. Devuelve el motivo (para la traza de la radio) o null si la capa suena.
  //   · break (baraja-de-breaks.js, 10-24): la capa que su break calla.
  //   · subida y pico de los duros (baraja-de-builds.js): la capa que descansa, con el compás de la nota.
  //   · la vuelta de blues que baja (vuelta-que-baja.js, 11-18).
  //   · quién abre la canción (quien-abre.js, 11-19): la capa que aún no ha entrado en la intro.
  //   · la cara sin bajista (violão e voz, 12-26): el clip de siembra trae cuatro notas y, si la frontera de canción llega
  //     antes que su relevo, sonaba un compás de contrabajo suelto.
  function porQueCallaPorLasCartas(trackLower, absoluteStep) {
    if (/^bass($|_)/.test(trackLower) && window.BajoDeClip?.laCaraNoLlevaBajo?.()) return 'cara-sin-bajo';
    const genero = state.autoComposerGenre;
    if (String(state.autoComposerMacroPhase || "").toLowerCase() === "break"
        && window.BarajaDeBreaks?.capaSuenaEnElBreak?.(genero, trackLower) === false) return 'calla-en-el-break';
    if (!Number.isFinite(absoluteStep)) return null;
    if (window.CancionPartida?.capaCalla(trackLower, absoluteStep)) return 'el-vacio-antes-de-reventar';
    if (window.BarajaDeBuilds?.capaSuena?.(genero, trackLower, Math.floor(absoluteStep / (Number(window.STEPS) || 16))) === false) return 'descansa-en-la-baraja';
    if (window.VueltaQueBaja?.capaSuena?.(genero, trackLower, absoluteStep) === false) return 'calla-en-la-vuelta-que-baja';
    if (window.QuienAbre?.capaSuena?.(genero, trackLower, absoluteStep) === false) return 'aun-no-ha-entrado-en-la-intro';
    if (window.VocesQueAsoman?.capaSuena?.(genero, trackLower, Math.floor(absoluteStep / (Number(window.STEPS) || 16))) === false) return 'aun-no-ha-asomado';
    if (window.BajistaDeLaCancion?.capaSuena?.(genero, trackLower, absoluteStep) === false) return 'el-bajo-descansa';   // bajista-de-la-cancion.js
    if (window.MiedoDeDark?.capaSuena?.(trackLower, absoluteStep) === false) return 'el-vacio-de-dark';   // miedo-de-dark.js, 12-12
    return null;
  }

  function triggerArrangementTrackStep(
    trackId,
    step,
    playTime,
    velocity,
    stepDur = stepDuration(),
    absoluteStep = null,
    trackMix = null,
  ) {
    // FIX: Validar tiempo antes de procesar para evitar errores de AudioBufferSourceNode
    if (!Number.isFinite(playTime) || !Number.isFinite(stepDur)) {
      console.warn('[triggerArrangementTrackStep] Tiempo inválido:', { trackId, playTime, stepDur });
      return;
    }
    const trackLower = String(trackId || "").toLowerCase();
    // MONITOR (2026-10-11): la hora del paso, para que el golpe o la caída se pinten donde suenan.
    if (window.Bitacora && window.Bitacora.activa) window.Bitacora.pasoEmpieza(trackLower, playTime);
    // EL CORTE ANTES DEL DROP (2026-08-30): los últimos pasos del compás que precede a la
    // sección fuerte no suenan — ni percusión ni música. run-bar arma la bandera compás a
    // compás (ver "EL CORTE ANTES DEL DROP" allí) y aquí se ejecuta, que es por donde
    // pasan todos los disparos. Silencio de NOTAS, no un fundido: un corte se oye porque
    // es seco. Se sale antes de cualquier traza para que las sondas no cuenten como
    // disparado lo que no ha sonado.
    // EL FINAL DE LA CANCIÓN: en el último compás calla lo que marca el tiempo y quedan
    // las voces que sostienen — ver src/autocomposer/final-de-cancion.js.
    if (typeof window.finalDeCancionCalla === 'function' && window.finalDeCancionCalla(trackLower, step)) return;
    // LA INTRO APOTEÓSICA: durante la subida solo suenan percusión y bajo (lo que no
    // necesita banco cargado). Las voces melódicas entran con el impacto — ver
    // src/audio/intro-apoteosica.js.
    if (typeof window.introCallaEstaPista === 'function' && window.introCallaEstaPista(trackLower)) return;
    // EL CORTE DE LA RUPTURA SALVAJE (plan-de-cancion.js, 2026-10-08): tras el estallido, TODO calla
    // tres tiempos —batería, bajo y melodías— y el groove vuelve de golpe en el cuarto. El silencio
    // entero es lo que convierte la ametralladora en un golpe y no en ruido.
    if (window.state && window.state.__gestoHipnotico && window.state.__gestoHipnotico.tipo === 'ruptura-corte') {
      const pasosDelCompasRuptura = window.STEPS || 16;
      const pasoDeLaRuptura = ((Number(step) % pasosDelCompasRuptura) + pasosDelCompasRuptura) % pasosDelCompasRuptura;
      if (pasoDeLaRuptura < pasosDelCompasRuptura * 0.75) return;
    }
    // El evento único se comprueba aparte del corte: si alguien apaga CORTE_ANTES_DEL_DROP
    // para comparar a oído, el momento importante de la canción debe seguir ocurriendo.
    if (window.__corteAntesDelDrop === true || window.__gateDelEventoUnico) {
      const pasosPorCompasCorte = window.STEPS || 16;
      const pasoEnCompas = ((Number(step) % pasosPorCompasCorte) + pasosPorCompasCorte) % pasosPorCompasCorte;
      // EL EVENTO ÚNICO manda sobre el corte normal cuando está armado (una vez por
      // canción): un compás entero de vacío, la voz sola, o la doble parada. Ver
      // src/autocomposer/evento-unico.js.
      const eventoUnico = window.__gateDelEventoUnico;
      if (eventoUnico) {
        const esSolista = /(^|_)(lead|solo|melody|vocal)(_|$)/.test(trackLower);
        const calla = Array.isArray(eventoUnico.huecos)
          ? eventoUnico.huecos.includes(pasoEnCompas)
          : pasoEnCompas >= pasosPorCompasCorte - Math.max(1, Number(eventoUnico.pasos) || 0);
        // "La voz sola" es lo contrario de callar al solista: calla todo MENOS él.
        if (calla && !(eventoUnico.exceptoLead && esSolista)) return;
      } else {
        const pasosDeCorte = Math.max(1, Math.min(8,
          Number.isFinite(Number(window.CORTE_PASOS)) ? Number(window.CORTE_PASOS) : 2));
        if (pasoEnCompas >= pasosPorCompasCorte - pasosDeCorte) return;
      }
    }
    if (window.__radioTrace && window.__RADIO_RENDER_OFFLINE === true) {
      window.__radioTrace.trigger = window.__radioTrace.trigger || {};
      window.__radioTrace.trigger[trackLower] = (window.__radioTrace.trigger[trackLower] || 0) + 1;
    }
    const trackIsDrumLike = isDrumLikeInstrument(trackId, trackId);
    const trackIsBassRole = trackLower === "bass" || /^bass($|_)/.test(trackLower);
    // LAS CARTAS DE LA CANCIÓN CALLAN CAPAS TAMBIÉN AL SONAR (break, subida, vuelta de blues, intro): ver
    // porQueCallaPorLasCartas, arriba. La batería no pasa por aquí: cada carta deja su arranque a sus reglas.
    const callaPorLasCartas = trackIsDrumLike ? null : porQueCallaPorLasCartas(trackLower, absoluteStep);
    if (callaPorLasCartas) {
      traceRadioSalida(trackLower, callaPorLasCartas);
      return;
    }
    // EL BAJO ESPERA A LA GUITARRA SOLA (crossover, guitarra-del-riff.js): calla mientras la guitarra de esta canción
    // toca su frase sola y, en el golpe final, después del uno.
    if (trackIsBassRole && window.RiffDeBajoDeCancion?.forma?.bandaCalla(absoluteStep)) {
      traceRadioSalida(trackLower, 'espera-a-la-guitarra');
      return;
    }
    // LA PAREJA LEE EL BOMBO QUE SUENA (2026-10-24, motor de club). El bajo se escribe por clip, antes de que run-bar
    // decida el redoble del bombo de ese compás: medido con el arnés, el bajo pisa el bombo en el 0-4 % de sus ataques,
    // pero en los compases con golpes de más (X...X...X...XXXX al final de frase, X.XX del build de trance) sube al 6-26 %
    // — justo en la transición, donde más barro hace. En la familia de club, si el bombo da en este paso un golpe FUERA
    // de las negras, el bajo cede: el redoble suena solo. Knob: PAREJA_CEDE_AL_REDOBLE.
    if (trackIsBassRole && window.PAREJA_CEDE_AL_REDOBLE !== false && state.autoComposerEnabled
        && window.EscenasAB && window.EscenasAB.esGeneroDelMotorDeClub(state.autoComposerGenre)) {
      const pasosDelCompasPareja = window.STEPS || 16;
      const pasoDeLaPareja = ((Math.round(Number(step) || 0) % pasosDelCompasPareja) + pasosDelCompasPareja) % pasosDelCompasPareja;
      const golpeDelBombo = (state.patterns && Array.isArray(state.patterns.kick)) ? state.patterns.kick[pasoDeLaPareja] : 0;
      if (pasoDeLaPareja % 4 !== 0 && (Number(golpeDelBombo) > 0 || golpeDelBombo === true)
          && (typeof window.drumPhaseGate !== 'function' || window.drumPhaseGate('kick', pasoDeLaPareja))) {
        traceRadioSalida(trackLower, 'cede-al-redoble');
        return;
      }
    }
    const backingGrooveActivo = window.AUTODJ_DRUMS_BACKING_GROOVE === true
      && state.autoComposerEnabled
      && (trackIsDrumLike || trackIsBassRole);
    // FORMA DE CANCIÓN (song-shape.js): arco GLOBAL de la canción — clímax final
    // (+~7%) y despedida (−~22% en los últimos compases antes del reroll). Se aplica
    // aquí, a TODOS los tracks (batería y melódicos), para que la banda entera
    // respire el mismo arco a la vez. Opt-out A/B: window.SONG_SHAPE = false.
    // ARCO DE LOUDNESS MACRO (song-shape + energía de fase): es VOLUMEN, no articulación. Se
    // acumula aparte en macroArcLoudnessMul para DESACOPLARLO de la elección de capa de sample
    // (pp/mf/ff). Sin esto, en intro/break el lead cae al sample 'pp' (soplado/nasal) = "fantasmal/
    // cua cua": no sonaba más bajo, sonaba OTRA muestra, la fea. Ahora el arco solo baja el gain;
    // el TIMBRE lo elige la velocity de articulación (nota+humano+acento).
    let macroArcLoudnessMul = 1;
    if (state.autoComposerEnabled && typeof window.getSongShapeVelocityMul === "function") {
      const songShapeMul = window.getSongShapeVelocityMul();
      velocity *= songShapeMul;
      if (Number.isFinite(songShapeMul) && songShapeMul > 0) macroArcLoudnessMul *= songShapeMul;
    }
    // BUILD QUE SE OYE (r185): multiplicador de energía por FASE macro (crescendo del build,
    // pegada del drop, retirada del break) — lo calcula apply-macro-structure 1×/compás.
    if (state.autoComposerEnabled && Number.isFinite(Number(state.__phaseEnergyVelMul))) {
      const phaseEnergyMul = Number(state.__phaseEnergyVelMul);
      velocity *= phaseEnergyMul;
      if (phaseEnergyMul > 0) macroArcLoudnessMul *= phaseEnergyMul;
    }
    // DESPEDIDA (run-bar): los últimos compases de la canción se apagan. Va
    // aparte del multiplicador de fase porque ese se recalcula 1×/ciclo y la ventana de cierre
    // es más corta que esa rejilla — la fase nunca llega a decir "outro".
    if (state.autoComposerEnabled && Number.isFinite(Number(state.__despedidaVelMul))) {
      const despedidaMul = Number(state.__despedidaVelMul);
      velocity *= despedidaMul;
      if (despedidaMul > 0) macroArcLoudnessMul *= despedidaMul;
    }
  
    // PRIMERO: Obtener el clip activo para ver si tiene instrumento propio
    const activeClip = (Number.isFinite(absoluteStep) && arrangementState?.enabled)
      ? getActiveArrangementClipForTrack(trackId, absoluteStep)
      : null;
    if (activeClip?.muted) { traceRadioSalida(trackLower, 'clip-muted'); return; }
    // GOBERNADOR DE DENSIDAD: ¿le toca callar a esta voz en este compás? Medido, el motor
    // tenía 5-7 alturas distintas sonando el 100% del tiempo en orquesta y clásica — nadie
    // gobernaba el total de voces, sólo había módulos que añadían. Decide POR COMPÁS y por
    // turnos (ver gobernador-de-densidad.js); la base rítmica y el bajo no pasan por aquí.
    // Se anota la salida para que el panel de radio distinga "calla porque toca" de un fallo.
    if (typeof window.densidadPermiteVoz === 'function'
        && !window.densidadPermiteVoz(trackLower, absoluteStep)) {
      // POR QUÉ no pasó, que no siempre es "le tocaba callar" (2026-08-26). El gobernador
      // descarta de las CANDIDATAS a toda voz con el canal a volumen ~0 —y con razón: una
      // pista muda no debe gastar plaza—, así que devuelve false también cuando quien la
      // apagó fue OTRO: la orquestación por sección, el arco étnico, el usuario. Todo eso
      // se estaba anotando como `densidad-turno` y el panel decía "el gobernador la ahoga"
      // de pistas que el gobernador ni había llegado a valorar.
      //
      // Medido en celta: la flauta salía con 68 `densidad-turno` y cero notas, y al mirarlo
      // de cerca el gobernador la PERMITE el 42 % de los compases — lo que estaba a cero era
      // su fader (el arco la deja fuera de intro/tuneA/bridge/outro). Dos causas opuestas
      // bajo la misma etiqueta: una pide tocar el reparto de voces y la otra no tocarlo.
      const canalDeLaVoz = state.channels?.[trackId];
      const faderACero = canalDeLaVoz
        && !canalDeLaVoz.muted
        && Number(canalDeLaVoz.volume ?? 1) <= 0.01;
      traceRadioSalida(trackLower, faderACero ? 'fader-cero' : 'densidad-turno');
      return;
    }
  
    // PRIORIDAD: Instrumento del CLIP > Instrumento del TRACK > Default
    const clipInstrument = String(activeClip?.instrument || "").trim();
    const trackInstrument = String(state.channels?.[trackId]?.instrument || "").trim();
    const assignedInstrumentRaw = clipInstrument || trackInstrument;
  
    // FIX: Si el track es de drums, NO usar instrumentos melódicos
    // Esto previene que guitarras, bajos, etc. suenen en tracks de kick, snare, clap, hihat
    const instrumentIsMelodic = assignedInstrumentRaw && !isDrumLikeInstrument(assignedInstrumentRaw, "");
    const assignedInstrument = (trackIsDrumLike && instrumentIsMelodic)
      ? ""  // Track de drums con instrumento melódico → ignorar instrumento
      : ((!trackIsDrumLike && isDrumLikeInstrument(assignedInstrumentRaw)) ? "" : assignedInstrumentRaw);
    // FIX Fase C: mapeo explicito por genre+trackRole primero. Si no hay match,
    // fallback al primaryBank del genre identity (behavior legacy).
    const explicitGenreTrackInst = (state.autoComposerEnabled && typeof getGenreTrackInstrument === "function")
      ? getGenreTrackInstrument(state.autoComposerGenre, trackId)
      : null;
    const autoDjGenreInstrument = (state.autoComposerEnabled && AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY?.[state.autoComposerGenre])
      ? (AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[state.autoComposerGenre].primaryBank || AUTO_COMPOSER_GENRE_INSTRUMENT_IDENTITY[state.autoComposerGenre].fallbackPreset)
      : null;
    const genreInstrumentOk = autoDjGenreInstrument && !trackIsDrumLike && !trackIsBassRole;
    // Un instrumento de canal GENÉRICO ('lead'/'pad' — los defaults de fábrica)
    // NO debe ganar al mapeo idiomático del género: en acid el arp llegaba como
    // "lead" (default del canal) en vez de 'acid' → perdía su preset Y de paso
    // robaba el banco global (bass-electric) por la regla de genéricos. El
    // instrumento ESPECÍFICO del clip/canal (trumpet, rhodes…) sigue mandando.
    // LAS DOS LISTAS ESTABAN DESALINEADAS (2026-09-01, del oído del usuario: "el órgano hace
    // música de Transilvania" en un género que pide RHODES). getDefaultMelodicInstrumentForTrack
    // (instrument-sync.js) declara en su propio comentario que reparte "PRESETS genéricos
    // (sub/pad/lead/organ/guitar) que existen para que el mapa idiomático del género pueda
    // pisarlos"… pero aquí solo se reconocían cinco nombres y `organ`, `sub` y `guitar` NO
    // estaban. Consecuencia: un canal de teclas —el default de /piano|keys|rhodes|organ|clav/
    // es literalmente `organ`— quedaba PEGADO y ganaba al mapa para siempre, así que el pad
    // cálido de Rhodes sonaba como un Hammond sostenido. Es la misma clase de fallo que ya
    // mordió con `flute` (documentada ahí mismo): dos listas gemelas que divergen.
    // `sub` y `guitar` ESTUVIERON aquí unas horas (2026-09-01) y se RETIRARON el mismo día:
    // los añadí "por completitud" del comentario de la tabla, sin queja que los respaldara, y
    // el efecto fue cambiar timbres calibrados de tapadillo — en hardtechno el bajo pasó de
    // `sub` (senoidal, el sonido de meses) a `infernalbass` (denso y distorsionado, lo que el
    // mapa declara), y el usuario lo oyó como "un efecto denso/eco en el bass… ¿hemos metido
    // algún bug?". Que el canal pegado gane al mapa AHÍ es formalmente un bug, pero es el
    // sonido que el oído aprobó: cambiarlo merece su propia decisión A/B, no un efecto
    // colateral. `organ` se queda: ese sí venía de una queja verificada (el pad de Rhodes
    // sonando a Hammond — "música de Transilvania").
    const assignedEsGenerico = /^(lead|pad|synth|pluck|bell|organ)$/.test(assignedInstrument);
    // BASS: el banco del bajo lo MANDA el género/receta (getGenreTrackInstrument ya incorpora
    // recipe.bassBank), NO el instrumento heredado del canal. Al arranque / PRIMERA canción el canal
    // arranca en "bass-electric" (default de fábrica) y el sync por-género aún no lo ha corregido →
    // sonaba el SAMPLE de bajo ELÉCTRICO donde el género pide otro (contrabajo en flamenco/celta/jazz/
    // árabe, sub/reese en electrónicos): "se cuela el bajo eléctrico, sobre todo en la 1ª canción".
    // Es la clase COMPLETA (todos los géneros de bajo≠eléctrico), no solo flamenco. Si con el AutoDJ
    // activo el género pide un bajo distinto del heredado, ESE gana.
    const bassGenreWins = trackIsBassRole && state.autoComposerEnabled
      && explicitGenreTrackInst && explicitGenreTrackInst !== "none"
      && explicitGenreTrackInst !== assignedInstrument;
    // LOS INVITADOS DEL PLAN MANDAN EN SU TRAMO (carta de la canción I4-I6, 2026-10-15): el timbre de una vez y la voz
    // invitada ganan incluso a un instrumento de canal específico (el supersaw del lead de club, la guitarra del
    // solista de rock), que si no se quedaba siempre — «manda sobre todo lo demás durante ese tramo», como dice la
    // voz invitada desde el 09-08 y no se cumplía. Solo si el banco del mapa ES el invitado de este compás.
    const pasosDelInvitado = Number(window.STEPS) || 16;
    const invitadoDelPlan = explicitGenreTrackInst && typeof window.PlanDeCancion?.bancoInvitadoEn === 'function'
      && window.PlanDeCancion.bancoInvitadoEn(trackId, Math.floor(Math.max(0, Number(state.playbackStepCounter) || 0) / pasosDelInvitado)) === explicitGenreTrackInst
      ? explicitGenreTrackInst : "";
    const safeInstrumentId = invitadoDelPlan || (bassGenreWins ? explicitGenreTrackInst : "")
      || (assignedInstrument && !(assignedEsGenerico && explicitGenreTrackInst) ? assignedInstrument : "")
      || (explicitGenreTrackInst && !trackIsDrumLike ? explicitGenreTrackInst : "")
      || assignedInstrument
      || (genreInstrumentOk ? autoDjGenreInstrument : "")
      || (!trackIsDrumLike && !trackIsBassRole ? getDefaultMelodicInstrumentForTrack(trackId) : "");
    const hasAssignedInstrument = safeInstrumentId.length > 0;
    const isAssignedDrumInstrument = hasAssignedInstrument ? isDrumLikeInstrument(safeInstrumentId) : isDrumLikeInstrument(trackId, trackId);
  
    // FIX: Si hay instrumento asignado (del clip o track), calcular categoría desde ese instrumento
    // NO usar la categoría guardada del clip que puede estar desactualizada
    const effectiveCategory = hasAssignedInstrument
      ? (typeof inferClipInstrumentCategory === "function"
          ? inferClipInstrumentCategory(trackId, safeInstrumentId)
          : String(activeClip?.instrumentCategory || "").toLowerCase())
      : String(activeClip?.instrumentCategory || trackId || "").toLowerCase();
    const clipIsDrumLike = /(drum|kick|snare|hihat|hat|clap|perc)/.test(effectiveCategory);
    // INTRO LIBRE (2026-08-23, dramaturgia étnica: taqsim / alap / falseta a solo). Lo arma
    // run-bar (state.__introLibre) durante la fase intro de arabic/indian/flamenco; aquí
    // calla kick/snare/hihat/clap/perc (el bajo sostiene el bordón). Está en ESTA ruta y no
    // solo en triggerDrumSound porque la percusión del AutoDJ dispara por aquí.
    // + TACET DE CONJUNTO (2026-08-23): __songFinalTacet (la cadencia final respira sin
    // batería) y __songDrumTacet (stop-time: la banda calla y el lead canta solo) los armaba
    // run-bar desde 07-23 pero solo los leía triggerDrumSound — por donde NO pasa esta
    // percusión. Eran sellos sin lector: medido 0 golpes callados. Ahora se leen aquí.
    const esPistaPercusiva = clipIsDrumLike || /^(kick|snare|hihat|clap|perc|drums)/.test(trackLower);
    const tacetArmado = state.__songFinalTacet === true || state.__songDrumTacet === true;
    if (((state.__introLibre === true) || tacetArmado)
        && esPistaPercusiva && !/bass/.test(trackLower)) {
      if (window.__introLibreStats) {
        if (tacetArmado) window.__introLibreStats.tacet = (window.__introLibreStats.tacet || 0) + 1;
        else window.__introLibreStats.callados += 1;
      }
      return;
    }
    if (window.__introLibreStats && esPistaPercusiva) {
      const faseStats = String(state.autoComposerMacroPhase || '?');
      window.__introLibreStats.porFase[faseStats] = (window.__introLibreStats.porFase[faseStats] || 0) + 1;
    }
    // Bajos SINTETICOS (sub, 808, reese) → triggerBass. Pero samples REALES
    // como "bass-electric"/"upright-bass" matcheaban por nombre y quedaban
    // excluidos del sampler, sonando como 808 aunque hubieras cargado el sample.
    // Fix: si el instrumento pertenece a INSTRUMENT_REAL_SAMPLER_BANKS, usar
    // el sampler aunque sea bass-like.
    const realSamplerBanks = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const isRealSampledBass = hasAssignedInstrument
      && Object.prototype.hasOwnProperty.call(realSamplerBanks, safeInstrumentId);
    // LA CAPA MEDIA DEL BAJO TOCA SU CLIP (2026-09-29). `bass-mid` (techno, minimal, industrial)
    // es un preset del sinte de instrumento que da la DEFINICIÓN del bajo una octava sobre el sub.
    // Por llevar "bass" en el nombre caía en triggerBass: no sonaba su preset ni sus notas, sino
    // otra vez el sub, en el mismo instante (medido: 34 de 102 notas de bajo duplicadas en un
    // render de techno). (Knob BASS_MID_CON_SU_PRESET pagado el 2026-10-20: siempre activo.)
    const esCapaMediaDelBajo = safeInstrumentId === "bass-mid" && true;
    // EL BAJO SINTÉTICO TOCA SU LÍNEA (2026-09-29/30). Las pistas de bajo con instrumento
    // bass-like (sub, reese, infernalbass) no tocaban sus notas COMPUESTAS: sonaba triggerBass, que
    // no recibe altura y lee state.bassNotesByStep. En la electrónica esa línea NO la escribe el
    // compositor sino un gancho creativo de Markov (enhanced-markov.js: frontera de frase, un dado
    // y cooldowns de reloj de pared). Medido: en la exportación el dado dejó 8 notas repetidas todo
    // el render; en la radio no escribió nada y las 78-111 llamadas salieron con la línea vacía →
    // triggerBass calla fuera de los pulsos: sin sub en la radio de techno, hardtechno, trance…
    // En los géneros de la tabla la pista toca su clip con su preset (bass_synth y reese, y la pista
    // `bass` donde es ella la que lleva el bajo rodante compuesto: trance, goa, psytrance; donde el
    // grave está delegado, su clip va vacío y calla como antes).
    // Knob: window.BASS_SINTETICO_TOCA_SU_CLIP = true (todos) | false (ninguno).
    const bajoSinteticoTocaSuClip = (window.BASS_SINTETICO_TOCA_SU_CLIP === true
      || (window.BASS_SINTETICO_TOCA_SU_CLIP !== false
        && GENEROS_CON_BAJO_SINTETICO_EN_SU_LINEA.has(generoParaElBajoSintetico(state.autoComposerGenre))));
    const isAssignedBassInstrument = hasAssignedInstrument && !isRealSampledBass && !esCapaMediaDelBajo && !bajoSinteticoTocaSuClip && isBassLikeTrack("", safeInstrumentId);
    // Percusión SAMPLEADA real (metal-perc como instrumento de canal con clip MIDI
    // propio, p.ej. la capa Metal Perc de industrial): el nombre drum-like la excluía
    // del sampler → el clip quedaba mudo o caía al synth genérico. Igual que
    // isRealSampledBass: si el instrumento es un banco real, usar el sampler.
    const isRealSampledPerc = hasAssignedInstrument && isAssignedDrumInstrument
      && Object.prototype.hasOwnProperty.call(realSamplerBanks, safeInstrumentId);
    const useInstrumentSynth = hasAssignedInstrument
      && (!isAssignedDrumInstrument || isRealSampledPerc)
      && !isAssignedBassInstrument
      && (!clipIsDrumLike || isRealSampledPerc);
  
    const userPan = clamp(Number(trackMix?.pan) || 0, -1, 1);
    // Sin pan manual del usuario y con el AutoDJ componiendo, usar el paneo por ROL como
    // base para dar imagen estéreo (ver getAutoDjRolePan).
    let mixPan = (userPan === 0 && state.autoComposerEnabled)
      ? getAutoDjRolePan(trackId)
      : userPan;
    // AUTOPAN (espacio en movimiento, src/effects/space-motion.js): offset senoidal
    // lento por rol sumado AL DISPARAR cada nota (pan sequencing). Solo sin pan
    // manual y en géneros con movimiento (la función devuelve 0 en el resto).
    if (userPan === 0 && typeof window.getAutoDjAutopanOffset === "function") {
      mixPan = clamp(mixPan + window.getAutoDjAutopanOffset(trackId), -1, 1);
    }
    // VOLUMEN = trackMix (fader manual del arrangement) × CANAL (mezcla VIVA por
    // sección: SectionOrchestration/automix/usuario vía setChannelVolume). Antes
    // trackMix tenía prioridad EXCLUYENTE → si existía, el volumen de canal se
    // IGNORABA para las voces de clips: toda la orquestación por sección y los
    // trims eran inertes ("le bajo el volumen y no afecta a lo que suena" —
    // cazado en vivo: setChannelVolume(0.6) y la voz seguía igual de alta).
    const channelVolumeLive = clamp(Number(state.channels?.[trackId]?.volume ?? 1), 0, 1);
    const trackFaderVolume = clamp(Number(trackMix?.volume ?? 1), 0, 1);
    const mixVolume = clamp(trackFaderVolume * channelVolumeLive, 0, 1);
    // EL VOLUMEN DEL CANAL YA LO PONE EL NODO DEL CANAL MELÓDICO (2026-10-06): a las voces que salen por
    // triggerInstrumentOneShotAt se les pasa solo el fader del arreglo; el canal lo aplica el GainNode de
    // su pista (trigger-one-shot: fader). Multiplicarlo también aquí sería volumen al cuadrado. El cero
    // sigue siendo cero (no se crea la voz). Percusión y bajo del secuenciador siguen con mixVolume.
    const faderEnElNodo = window.CANAL_MELODICO_POR_PISTA !== false && (window.FaderMelodico ? window.FaderMelodico.activo() : window.FADER_MELODICO_EN_NODO !== false);
    const volumenDeVoz = faderEnElNodo ? (channelVolumeLive > 0.001 ? trackFaderVolume : 0) : mixVolume;
    // RESPIRACIÓN DEL FILTRO (2026-08-15): ver deltaCutoffContinuo. Ciclo lento que hace
    // ondular el cutoff de cada voz alrededor del valor del canal, para que el timbre
    // evolucione con el tiempo en vez de quedarse clavado. Se suma en la LECTURA para no
    // pelearse con los cinco escritores de filterCutoff. Cero en banda y en acústicos.
    // OJO DOBLE DELTA (2026-08-25): cuando el llamador es schedule-note, trackMix.filter
    // YA trae la respiración (y la firma) sumadas sobre el cutoff del canal — volver a
    // sumarlas aquí las aplicaba DOS veces (respiración ±900 → ±1800 Hz). Los deltas solo
    // se añaden en la ruta de FALLBACK (preview/piano-roll, que pasan sin trackMix.filter).
    const filterViene = trackMix?.filter != null && Number.isFinite(Number(trackMix.filter));
    const mixFilterBase = Number(trackMix?.filter ?? state.channels?.[trackId]?.filterCutoff ?? 12000);
    const respiracionMixFilter = (!filterViene && typeof window.deltaCutoffContinuo === 'function')
      ? window.deltaCutoffContinuo(trackId, (audioCtx ? audioCtx.currentTime : 0)) : 0;
    // FIRMA DE FILTRO (gancho tímbrico por canción, continuous-automation.js): mismo trato.
    const firmaMixFilter = (!filterViene && typeof window.deltaCutoffFirma === 'function')
      ? window.deltaCutoffFirma(trackId, mixFilterBase) : 0;
    const mixFilter = Math.max(120, Math.min(18000, mixFilterBase + respiracionMixFilter + firmaMixFilter));

    // MUTE/SOLO del mixer también GOBIERNAN las voces one-shot de los clips.
    // Antes este trigger los ignoraba: con un canal en solo seguían sonando las
    // guitarras/lead/bajo de los clips ("sigo escuchando las guitarras igual" con
    // bass en solo — verificado en vivo). El mixer debe mandar sobre TODO lo que
    // suena, también sobre estas voces.
    const trackIsMuted = (state.muted instanceof Set && state.muted.has(trackId))
      || Boolean(state.channels?.[trackId]?.muted);
    const mutedBySolo = (state.soloed instanceof Set)
      && state.soloed.size > 0
      && !state.soloed.has(trackId);
    // UN CERO DEL USUARIO ES SILENCIO; UNO DEL GOBERNADOR, NO (2026-07-31).
    //
    // Oído: "lo he puesto a 0 y sigue sonando". Comprobado con sonda y es literal: la pista
    // `instrument` ni siquiera tiene nodo de ganancia de canal (window.channels.instrument.gain
    // sale undefined), así que el fader del mixer no está en la cadena de audio. Lo único que
    // aplica el volumen es el multiplicador que se hornea dentro de cada voz al crearla — y ese
    // pasa por un SUELO (`Math.max(0.10, v)`), pensado para que una pista mezclada muy bajita no
    // desaparezca. Con el fader a cero ese suelo la deja sonando a −20 dB. Ni suena ni calla.
    //
    // Quitar el suelo del todo ya se probó hoy y fue peor: convirtió cada hueco de la
    // orquestación por sección en un agujero seco ("silencios forzados, parones a drede"). El
    // suelo es correcto para los ceros AUTOMÁTICOS; el fallo es aplicarlo también a los del
    // usuario, que son una orden explícita, no una mezcla baja.
    //
    // Se distinguen por su origen: `trackMix.volume` es el fader del arreglo, siempre un gesto;
    // y en el canal, el sello `volumeUserTouchedAtMs` que planta setChannelVolume con
    // userTouched (el mismo que ya respetan los lazos de auto-mezcla). Un cero de esos dos es
    // silencio de verdad. Los del gobernador de respiración conservan su suelo.
    const ceroDelFaderDeArreglo = Number(trackMix?.volume) === 0;
    const ceroDelCanalPuestoPorElUsuario = channelVolumeLive === 0
      && typeof window.isChannelVolumeUserHeld === "function"
      && window.isChannelVolumeUserHeld(trackId);
    if (trackIsMuted || mutedBySolo || ceroDelFaderDeArreglo || ceroDelCanalPuestoPorElUsuario) return;
  
    // Si existe clip MIDI en arrangement para este step, disparar sus notas reales.
    // FIX: Si hay clip MIDI activo, SOLO disparar sus notas reales (no generar automáticas)
    const hasMidiClipActive = Boolean(activeClip?.midiClipId);
  
    if (useInstrumentSynth && activeClip) {
      const midiClipId = String(activeClip?.midiClipId || "").trim();
      const midiClip = getMidiClip(midiClipId);
      if (midiClip && Array.isArray(midiClip.notes) && midiClip.notes.length > 0) {
        const localStep = getClipLocalStep(activeClip, absoluteStep);
        // FIX consistencia con hasMidiNoteAtArrangementStep: si las notas caben en
        // STEPS (1 bar), cyclar cada bar aunque el clip dure 2+ bars. Antes el trigger
        // usaba durationBars*STEPS y no encontraba notas en la 2a mitad del clip
        // → silencio "cada otro bar" con clips de 2 bars y MIDI de 1 bar.
        // FIX: usar el MISMO criterio que hasMidiNoteAtArrangementStep (el gate):
        // decidir el loop por el STEP DE ARRANQUE máximo (maxStartStep < STEPS), no
        // por start+duration. Antes el gate cyclaba cada bar pero el trigger usaba
        // durationBars*STEPS → no hallaba notas en el 2º bar → silencio "cada otro bar".
        // maxStartStep DESDE LA CACHÉ del gate (2026-08-04). Esta línea hacía
        // `Math.max(...notes.map(...))` por PISTA y por PASO —miles de veces por segundo—:
        // un array intermedio, un spread que además puede lanzar RangeError con clips
        // largos, y presión de GC en el mismo hilo que lleva el reloj del transporte.
        // El gate (has-midi-note-at-step.js) ya cachea exactamente este valor y documenta
        // que sin caché causaba "GC pauses y freezes"; aquí se reutiliza esa misma caché en
        // vez de mantener dos cálculos del mismo número. Si no está disponible, se recurre
        // al cálculo de siempre (sin spread, que es el que podía reventar).
        const _metaClip = (typeof window.getArrangementMidiClipMeta === "function")
          ? window.getArrangementMidiClipMeta(midiClip, Math.max(1, Number(activeClip.durationBars || 1) * STEPS))
          : null;
        let maxStartStep;
        if (_metaClip && Number.isFinite(_metaClip.maxStartStep)) {
          maxStartStep = _metaClip.maxStartStep;
        } else {
          maxStartStep = -1;
          for (let _i = 0; _i < midiClip.notes.length; _i += 1) {
            const _s = Number(midiClip.notes[_i]?.startStep) || 0;
            if (_s > maxStartStep) maxStartStep = _s;
          }
          if (maxStartStep < 0) maxStartStep = 0;
        }
        // Clips del AutoDJ: longitud completa SIEMPRE (ver has-midi-note-at-step) —
        // el loop de 1 bar convertía al bajo etéreo esparso en un reloj por compás.
        const midiLength = window.esClipDelMotor(activeClip)
          ? Math.max(1, Number(midiClip.length) || 0, Math.max(1, Number(activeClip.durationBars || 1) * STEPS), maxStartStep + 1)
          : (maxStartStep < STEPS
            ? STEPS
            : Math.max(1, Number(midiClip.length) || 0, Math.max(1, Number(activeClip.durationBars || 1) * STEPS), maxStartStep + 1));
        const midiStep = localStep % midiLength;
        // LA CELDA LA DICE LA RESOLUCIÓN DEL CLIP (2026-11-03, PLAN-DIEZ F5.4): en un clip de pasos es el
        // `Math.round(startStep)` de siempre; en uno de ticks, la celda que contiene el tick (resolucion-de-clip.js).
        const resolucionDelClip = window.ResolucionDeClip;
        const notesAtStep = midiClip.notes.filter((note) => resolucionDelClip.celdaDeInicio(note, midiClip) === midiStep);
        if (notesAtStep.length > 0 && typeof triggerInstrumentOneShotAt === "function") {
          if (window.__traceVoices) {
            window.__voiceTrace = window.__voiceTrace || [];
            if (window.__voiceTrace.length < 240 && /(lead|solo|melody|pad|string|chord|keys)/.test(trackLower)) {
              window.__voiceTrace.push({
                ruta: 'DISPATCH',
                track: trackLower,
                instrument: safeInstrumentId,
                notes: notesAtStep.length,
                midiStep,
                activeVoices: typeof activeInstrumentVoiceCount !== 'undefined' ? activeInstrumentVoiceCount : null,
              });
            }
          }
          // FIX: Para guitarras en rock/punk/metal, convertir notas individuales a power chords
          const genre = String(state.autoComposerGenre || "").toLowerCase();
          // `electric` a secas tomaba por GUITARRA los tres bancos de bajo eléctrico
          // (bass-electric, bass-electric-slap, bass-electric-muted). Hoy no llega a
          // dispararse porque isRhythmChordTrack no incluye `bass`, pero es una trampa
          // esperando: bastaría que una pista de acordes usara un banco de bajo para que
          // se le añadiera la quinta de power chord en el registro grave, que es donde
          // menos margen hay. Se excluye explícitamente lo que sea bajo.
          const nombreBanco = String(safeInstrumentId).toLowerCase();
          const isGuitarInstrument = /(guitar|gtr|electric|distortion|overdrive)/.test(nombreBanco)
            && !/(^|[-_])(bass|sub)([-_]|$)/.test(nombreBanco);
          const isPowerChordGenre = ["rock", "punk", "metal"].includes(genre);
          const lowerTrackId = String(trackId || "").toLowerCase();
          const isLeadTrack = /(lead|solo|melody)/.test(lowerTrackId);
          const isRhythmChordTrack = /(guitar_rhythm|rhythm|chord|chords|keys)/.test(lowerTrackId);
          const shouldAddPowerChord = isGuitarInstrument
            && isPowerChordGenre
            && isRhythmChordTrack
            && !isLeadTrack;
          // FUERA DE LA VOZ DEL TEMA (2026-10-28, tocar encima: «la banda pisa la melodía»): mientras se toca encima de una
          // pestaña con voz, un clip melódico cuyas notas caen sobre todo donde canta el tema suena una octava abajo (o
          // arriba), entero. Lo decide tocar-encima-groove.js por clip; 0 sin tocar encima, sin voz o en batería y bajo.
          const fueraDeLaVoz = (!trackIsDrumLike && window.TocarEncima && window.TocarEncima.groove && midiClip)
            ? window.TocarEncima.groove.octavaFueraDeLaVoz(trackLower, midiClip.notes) : 0;
          const midiPitchesAtStep = notesAtStep
            .map((note) => Math.max(0, Math.min(127, Math.round(Number(note?.pitch) || 60))))
            .filter((midi, index, list) => list.indexOf(midi) === index)
            .sort((a, b) => a - b);
          const lowestMidiAtStep = midiPitchesAtStep[0];
          const alreadyHasPowerFifth = midiPitchesAtStep.some((midi) => midi === lowestMidiAtStep + 7);
          const canAppendSinglePowerFifth = shouldAddPowerChord
            && Number.isFinite(lowestMidiAtStep)
            && lowestMidiAtStep + 7 <= 127
            && !alreadyHasPowerFifth;
  
          // DEBUG: Verificar condición de power chord (solo en modo debug)
          if (DEBUG_PERF_LOGGING && step === 0 && /(guitar)/.test(String(trackId).toLowerCase())) {
            perfLog("PowerChord", `track=${trackId}, inst=${safeInstrumentId}, genre=${genre}, isGuitar=${isGuitarInstrument}, isPowerGenre=${isPowerChordGenre}, shouldAdd=${shouldAddPowerChord}`);
          }
  
          // Humanización para notas de clips MIDI
          const clipGenre = String(state.autoComposerGenre || "mixed").toLowerCase();
          const clipBpm = Number(state.bpm) || 120;
  
          // EL REGALO EN LA REPETICIÓN (2026-08-26): si la sección suena repetida, una voz
          // sube UNA OCTAVA toda la sección (lo sortea schedule-note en la frontera). El
          // lead solo si es SYNTH (subir un banco real una octava lo saca de sus zonas =
          // estirón chipmunk); con lead de banco real el regalo degrada al arp, siempre
          // seguro. Techo 96 para no salirse del registro útil.
          let regaloOctava = 0;
          {
            const regalo = state.__regaloActivo;
            if (regalo) {
              // El instrumento DEL LEAD (no el de esta pista): decide si el regalo de
              // octava puede ir al solista o degrada al arp.
              const instDelLead = String(state.channels?.lead?.instrument
                || state.channels?.melody?.instrument || '').toLowerCase();
              const leadEsSynth = !(typeof INSTRUMENT_REAL_SAMPLER_BANKS !== 'undefined'
                && INSTRUMENT_REAL_SAMPLER_BANKS[instDelLead]);
              if (regalo.tipo === 'arp-octava' && trackLower === 'arp') regaloOctava = 12;
              else if (regalo.tipo === 'lead-octava') {
                if (/^(lead|melody)$/.test(trackLower) && leadEsSynth) regaloOctava = 12;
                else if (trackLower === 'arp' && !leadEsSynth) regaloOctava = 12;   // degradación
              }
            }
            // EL REGALO CABE EN SU VENTANA O NO SE HACE (2026-09-24, panel del usuario en trance: "lead
            // se sale de su registro (máx MIDI 94, su ventana acaba en 90)"). La frase se escribe con
            // techo 84 —en 85+ la sierra del synth alia: frase-real-y-tema— y el regalo le sumaba una
            // octava entera con tope en 96: una frase que llega a 82 sonaba a 94. Ahora se mira la
            // ventana que el motor aplica de verdad a esta pista (la misma que lee el vigía, ya con el
            // desplazamiento por sección) contra la nota más AGUDA del clip: si la frase entera no cabe
            // una octava arriba, esta sección no lleva la octava. Por clip y no por nota, o el contorno
            // se partiría (unas notas arriba y otras no).
            if (regaloOctava) {
              const ventanaDelRegalo = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[trackLower];
              const techoDelRegalo = Array.isArray(ventanaDelRegalo) && Number.isFinite(ventanaDelRegalo[1])
                ? ventanaDelRegalo[1] : 88;
              let masAgudaDelClip = -Infinity;
              for (const notaDelClip of midiClip.notes) {
                const altura = Number(notaDelClip && notaDelClip.pitch);
                if (altura > masAgudaDelClip) masAgudaDelClip = altura;
              }
              if (masAgudaDelClip + regaloOctava > techoDelRegalo + 1) regaloOctava = 0;
            }
          }
          notesAtStep.forEach((note, noteIdx) => {
            const midi = Math.max(0, Math.min(regaloOctava ? 96 : 127, Math.round(Number(note?.pitch) || 60) + regaloOctava + fueraDeLaVoz));
            const noteVel = clamp((Number(note?.velocity) || 100) / 127, 0.05, 1.25);
            const noteDurSteps = Math.max(1, Math.round(resolucionDelClip.duracionEnPasos(note, midiClip) || 1));
            // Los límites siguen al TEMPO, no al reloj de pared: con el clamp fijo de antes
            // (0.12…2.2 s) una nota de compás entero perdía el 41% de su duración a 64 BPM y
            // una semicorchea se alargaba un 52% a 190. Ver noteSecondsFromSteps.
            let noteDurSec = (typeof window.noteSecondsFromSteps === 'function')
              ? window.noteSecondsFromSteps(noteDurSteps, opcionesDeDuracionDelColchon(trackLower, noteDurSteps, absoluteStep, stepDur))
              : Math.max(0.12, Math.min(2.2, stepDur * noteDurSteps));
            // GRACIA CORTA (2026-08-12, "las notas se pisan" en celta): una gracia (cut/
            // slide) debe durar 20-60 ms, pero durationSteps es ENTERO y el mínimo (1 paso)
            // son ~125 ms — la gracia quedaba SOLAPADA con la nota principal medio pulso,
            // el borrón. Las notas marcadas con graceMs (celta-idiom) duran ESO, en ms,
            // saltándose la rejilla de pasos. Solo acorta, nunca alarga.
            const graceMsNota = Number(note?.graceMs);
            if (Number.isFinite(graceMsNota) && graceMsNota > 0) {
              noteDurSec = Math.min(noteDurSec, Math.max(0.015, graceMsNota / 1000));
            }
            // PODA TÉRMICA de micro-notas (móvil bajo ahogo, la fija el governor): la tela
            // ghost/eco/orbit son decenas de notas FLOJAS y CORTAS por minuto en pistas de
            // relleno — cada una cuesta una voz entera (medido: ~61 nodos/s en ingravidez).
            // AQUÍ hay velocity/duración REALES de la nota (en schedule-note solo está la del
            // patrón — un primer intento allí no recortó nada). Lead y bass intactos.
            // NO PODAR EN UN RENDER OFFLINE (07-26): la poda es una medida TÉRMICA para el
            // hilo de audio del móvil en directo. En el render de la radio no hay hilo de
            // audio que ahogar — el trozo se calcula fuera de tiempo real — y aquí la poda
            // solo borraba música: en ingravidez (el género que la motivó) se lleva por
            // delante casi todo lo flojo y corto de chords/pad/strings, que es justamente de
            // lo que está hecho ese género. Se ve en el volcado del panel: bass, que está
            // EXENTO, sonaba al 100% (24/24) mientras chords caía al 11% y pad al 6%.
            // Mismo criterio por contexto que el pool de voces y los safety-timers.
            {
              const reliefTermico = Number(window.MOBILE_DENSITY_RELIEF);
              const enRenderOffline = window.__RADIO_RENDER_OFFLINE === true
                || (typeof OfflineAudioContext !== 'undefined' && typeof audioCtx !== 'undefined'
                    && audioCtx instanceof OfflineAudioContext);
              if (!enRenderOffline && Number.isFinite(reliefTermico) && reliefTermico < 1
                  && noteVel < 0.5 && noteDurSteps <= 2 && (midiStep % 2) === 1) {
                // `track` no existe en este ámbito (la pista es `trackId`, y su versión en
                // minúsculas ya está calculada arriba como trackLower): leerlo lanzaba
                // ReferenceError justo en la poda térmica de móvil — la rama que debía
                // AHORRAR notas tumbaba el disparo entero. Solo se veía en móvil con
                // MOBILE_DENSITY_RELIEF < 1, nunca en escritorio ni en el render offline.
                const trackTermico = trackLower;
                if (trackTermico !== "lead" && trackTermico !== "bass" && trackTermico !== "kick") {
                  traceRadioSalida(trackTermico, 'poda-termica');
                  return;
                }
              }
            }
  
            // EL CERO ES CERO (2026-08-28, cazado con trazarGanancia: guitar_rhythm con 44
            // notas a vel.entrada −34 dB — el dominio manda volumen 0, el scheduler lo
            // dobla en la velocity, y el suelo 0.05 del clamp RESUCITABA el silencio
            // como fantasma a −26 dB que las voces de sección bajaban a −33: inaudible
            // pero gastando voces y ensuciando. Es [clamps-y-suelos-resucitan-silencios]
            // en velocity). Por debajo del umbral la nota NO se dispara: silencio real.
            // Knob: window.VELOCITY_CERO_UMBRAL (def 0.03; 0 restaura el suelo viejo).
            const umbralCero = Number.isFinite(Number(window.VELOCITY_CERO_UMBRAL))
              ? Math.max(0, Number(window.VELOCITY_CERO_UMBRAL)) : 0.03;
            // v2 (oído 08-28 'ahora suenan pocas pistas' — regresión de la v1): el producto
            // velocity×nota baja de 0.03 LEGÍTIMAMENTE en fases suaves (break × despedida ×
            // nota blanda) y la v1 se comía esas notas. La firma del FANTASMA es otra: el
            // ARGUMENTO velocity ≈ 0 (el volumen-0 del gobernador doblado por el scheduler).
            // Se filtra solo esa firma; lo blando legítimo vuelve a sonar.
            if (velocity < umbralCero) { return; }   // forEach: return = saltar esta nota
            // Aplicar humanización expresiva
            let finalPlayTime = playTime;
            let finalVelocity = clamp(velocity * noteVel, 0.05, 1.3);
            let finalDuration = noteDurSec;
            // QUIÉN MUEVE LA NOTA (2026-09-11, panel: el violín de celta "fuera de rejilla med 29 ms" con el usuario
            // oyendo "quieren tocar muy rápido"). Tres etapas desplazan el ataque; se apunta lo que aporta cada una
            // para que la línea TIEMPO del panel diga cuál mete el ruido (ver src/debug/cazador-de-estiradas.js).
            const componentesTiempo = { humanizador: 0, rejilla: 0, agogica: 0 };
            // La dinámica COMPUESTA de la nota (la del MIDI, más la humanización): es la
            // que el compositor escribió — el arco de frase ya viene escrito en ella vía
            // applySharedPhraseArcToClipNotes y la acentuación métrica del bajo. Es la
            // fuente correcta para elegir CAPA de sample (ver nota abajo).
            let noteDynamicsForLayer = noteVel;
            // Vibrato del humanizador → su lector vive en trigger-one-shot (2026-08-25).
            // Solo el SOLISTA: en las voces de acorde/pad cada voz ondularía por su
            // cuenta = coro desafinado, no expresión.
            let vibratoParaNota = null;

            if (typeof humanizeMelodyNote === "function") {
              const humanized = humanizeMelodyNote(
                { midi, time: playTime, duration: noteDurSec, velocity: noteVel },
                step,
                clipGenre,
                { bpm: clipBpm, phrasePosition: step, phraseLength: 16, nextNoteExists: noteIdx < notesAtStep.length - 1, trackId }
              );
              componentesTiempo.humanizador = humanized.time - finalPlayTime;
              finalPlayTime = humanized.time;
              finalVelocity = clamp(velocity * humanized.velocity, 0.05, 1.3);
              noteDynamicsForLayer = humanized.velocity;
              // EL COLCHÓN NO SE TOCA EN STACCATO (2026-09-23): humanizeDuration acorta al 60-85 % toda
              // nota sin `nextNoteExists`, y aquí eso significa "otra nota en el MISMO acorde" — así que la
              // voz de arriba de cada acorde del pad, y todo colchón de una voz, salía SIEMPRE staccato: a
              // 140 BPM el pad de compás entero sonaba ~1,3 s de 1,71, un agujero por compás. En las
              // pistas de sostén del colchón ligado el humanizador puede alargar, no recortar.
              finalDuration = esColchonLigado(trackLower)
                ? Math.max(noteDurSec, humanized.duration) : humanized.duration;
              if (humanized.vibrato && humanized.vibrato.enabled
                  && /(^|[-_])(lead|solo|melody)([-_]|$)|guitar_lead/.test(trackLower)) {
                vibratoParaNota = humanized.vibrato;
              }
              // SUELO de duración del BAJO ("golpe y seco", 2026-07-08): la
              // humanización acorta notas SIN suelo (staccato idiomático, p.ej.
              // arabic) y el bajo quedaba en ~93ms de media — menos que el
              // cuerpo mínimo de un pizzicato → tic seco pese al camino curado.
              // Solo bajo: en la melodía la articulación corta es intencional.
              // Knob: BASS_MIN_NOTE_SEC (def 0.16).
              // (dieta móvil: en dispositivo real, notas más largas = más voces
              // de sampler solapadas — el suelo solo aplica fuera del teléfono
              // GATE DE GUITARRISTA (2026-08-28, "toca como notas sueltas sin
              // continuidad"): el sustain de la guitarra ELÉCTRICA por modelo, en el
              // punto único de disparo — alcanza TODAS las rutas (clip y patrón), como
              // el gate del bajo. «lamento» sostiene (×2), «peso» palm-mutea (×0.85),
              // «interruptor» seco (×0.9); sin modelo, un ×1.25 suave que quita el picoteo.
              // Solo eléctricas: las pulsadas acústicas ya ligan por clip (legato).
              const bancoGuitarraGate = /guitar/.test(lowerTrackId)
                ? String(state.channels?.[trackId]?.instrument || '').toLowerCase() : '';
              if (/guitar-electric|distorted/.test(bancoGuitarraGate)) {
                const modeloSustain = window.GuitarristaDeLaCancion ? window.GuitarristaDeLaCancion.modelo() : null;
                const mulSustain = (modeloSustain && Number.isFinite(modeloSustain.sustainMul))
                  ? modeloSustain.sustainMul : 1.25;
                // LET RING (2026-08-28, "suenan a toquecitos, más percusión que cuerda"):
                // las muestras tienen 3 s de cuerpo pero las figuras rápidas se escriben
                // en 90-150 ms — solo sonaba el ataque. Suelo de duración como el del
                // bajo (BASS_MIN_NOTE_SEC): la cuerda SIGUE sonando aunque la figura sea
                // corta, que es como suena una guitarra real (las notas se solapan y
                // resuenan). Por modelo: «lamento» deja cantar (0.45), «peso» NO (palm-mute
                // 0.12 — el chug seco es su idioma). Knob: GUITAR_RING_MIN_SEC.
                let sueloRing = Number.isFinite(Number(window.GUITAR_RING_MIN_SEC))
                  ? Math.max(0, Number(window.GUITAR_RING_MIN_SEC))
                  : ((modeloSustain && Number.isFinite(modeloSustain.ringSec)) ? modeloSustain.ringSec : 0.22);
                // EL GOLPE DE LA RÍTMICA DISTORSIONADA SE APAGABA EN ~250 ms (2026-11-09, detector «suena a
                // máquina» de scripts/ia + dos escuchas del usuario). Lo que separaba la rítmica de riff-boogie
                // (la peor de 72 caras) de la de stoner no era el ampli ni el drive ni la mano que apaga: era la
                // duración de cada golpe. Con el mismo riff, dejar sonar la cuerda 0,9 s la acercó a stoner
                // (−17,9 → −12,9; stoner −10), y el usuario: «suena menos cutre, aunque no se nota mucho».
                // Solo la rítmica con ampli de alta ganancia y ABIERTA: el palm-mute queda fuera (el chug seco es el
                // idioma de metal y punk). No se excluye por modelo de guitarrista: hardrock sortea «peso» e
                // «interruptor» dos de tres veces y con esa exclusión el arreglo no llegaba justo a la cara que lo
                // motivó (medido 11-09: riff-boogie seguía en 0,15 s). El techo en la barra de abajo sigue impidiendo
                // que cruce el cambio de acorde. Sin knob (el usuario no quiere A/B por knob y el censo de knobs está
                // en su tope): si hay que volver atrás, es un revert; si hay que afinarlo, es esta constante.
                // Metal queda fuera de momento: su perfil de rasgueo deja ABIERTAS la mayoría de las notas del riff
                // (thrash, medido: 1232 abiertas frente a 848 con palma) y el suelo triplicaba la duración del chug
                // (0,14 → 0,43 s). Es otro sonido, y en metal lo decide el oído del usuario antes que el detector.
                const RING_DE_LA_RITMICA_DISTORSIONADA_SEC = 0.7;
                const generoDelRing = String(state.autoComposerGenre || '').toLowerCase();
                if (lowerTrackId === 'guitar_rhythm'
                    && !/metal/.test(generoDelRing) && !Number.isFinite(Number(window.GUITAR_RING_MIN_SEC))) {
                  const driveDeLaCancion = Number(state.autoComposerAmpTone?.voiceDrive);
                  const conPalma = window.SueltaDeCuerda?.palmaDeLaNota?.({ pista: trackId, genero: state.autoComposerGenre, paso: absoluteStep, pasosEscritos: noteDurSteps, seccion: state.autoComposerMacroPhase }) === 'palm-mute';
                  if (driveDeLaCancion >= 50 && !conPalma) {
                    sueloRing = Math.max(sueloRing, RING_DE_LA_RITMICA_DISTORSIONADA_SEC);
                  }
                }
                // LA SOLISTA SOSTIENE HASTA LA SIGUIENTE (2026-10-06, oído: "las guitarras suenan
                // como notas sueltas, golpes en la cuerda — ta ta ra ta ta en vez de tatatararata").
                // Medido en el render de metal a solo: cada nota suena ~120 ms y cae 15-25 dB antes
                // de que entre la siguiente. Una eléctrica con ganancia no hace eso: la nota se
                // sostiene hasta que el dedo pisa la próxima. El suelo largo solo es posible porque
                // trigger-one-shot ahora apaga la nota anterior de la solista al entrar la nueva
                // (GUITARRA_SOLISTA_LIGADA): sin ese corte, alargar las notas las montaría.
                const sueloSolistaLigada = (window.GUITARRA_SOLISTA_LIGADA !== false && lowerTrackId === 'guitar_lead')
                  ? (Number.isFinite(Number(window.GUITARRA_SOLISTA_SOSTEN_SEC)) ? Number(window.GUITARRA_SOLISTA_SOSTEN_SEC) : 0.6)
                  : 0;
                finalDuration = Math.max(sueloRing, sueloSolistaLigada, finalDuration * mulSustain);
                // EL TACTO (lector de velSuave): «dedos» toca con dedos (tope 0.72),
                // la nota que canta acaricia (0.80) — la velocity nunca pasa del tacto del modelo.
                if (modeloSustain && Number.isFinite(modeloSustain.velSuave)) {
                  finalVelocity = Math.min(finalVelocity, modeloSustain.velSuave);
                }
                // EL RING NO CRUZA EL CAMBIO DE ACORDE (2026-08-28, oído: "en rock las
                // guitarras a veces suenan desafinadas/disonantes"): el let-ring y el
                // sustainMul (hasta ×2) alargan la nota más allá de la barra de compás,
                // que es donde cambia el acorde — la nota vieja sonando sobre la armonía
                // nueva ES la disonancia. Un guitarrista real apaga al cambiar de acorde.
                // Se deja un paso de cola para que no suene cortado en seco.
                const pasosPorCompasRing = window.STEPS || 16;
                  const pasoEnCompasRing = ((Math.round(Number(step) || 0) % pasosPorCompasRing) + pasosPorCompasRing) % pasosPorCompasRing;
                  const pasosHastaLaBarra = pasosPorCompasRing - pasoEnCompasRing;
                  const techoRing = (pasosHastaLaBarra + 1) * stepDur;   // +1 paso de cola
                  if (Number.isFinite(techoRing) && techoRing > 0.05) {
                    finalDuration = Math.min(finalDuration, techoRing);
                  }
              }
              if (note?.deadNote === true) {
                // DEAD NOTE (bass-line-generator): solo el thump del ataque — 50 ms de puerta,
                // por debajo del suelo de duración del bajo a propósito.
                finalDuration = 0.05;
              } else if (/bass/.test(lowerTrackId)
                  && (window.__NGM_REAL_MOBILE !== true)) {
                // ARTICULACIÓN DEL BAJO POR GÉNERO (2026-08-22, manos de bajista). El valor
                // escrito ya varía por patrón; lo que no variaba es CUÁNTO de ese valor suena.
                // El reggae se toca corto y gordo, el dub sostenido, el funk picado, el soul y
                // el jazz ligados: la misma figura es otro género según la puerta. Como el
                // pocket de la batería: una tabla por género, aplicada al disparar.
                const escrita = finalDuration;
                const gateBajo = gateDeBajoPorGenero(state.autoComposerGenre, state.autoComposerBandSection);
                finalDuration = escrita * gateBajo;
                const bassMinNoteSec = Number.isFinite(Number(window.BASS_MIN_NOTE_SEC))
                  ? Math.max(0.05, Number(window.BASS_MIN_NOTE_SEC)) : 0.16;
                // El suelo de 160 ms (audibilidad) anulaba el picado: una semicorchea de funk
                // escrita a 165 ms con puerta 0,5 volvía a 160 (medido: ratio 0,97). El suelo
                // escala con la puerta, nunca por debajo de 80 ms (el ataque entero del sample).
                const sueloBajo = gateBajo < 1 ? Math.max(0.08, bassMinNoteSec * gateBajo) : bassMinNoteSec;
                finalDuration = Math.max(finalDuration, sueloBajo);
                if (window.__traceVoices) {
                  const s = window.__bassGateStats || (window.__bassGateStats = { n: 0, escrita: 0, final: 0, genero: '' });
                  s.n += 1; s.escrita += escrita; s.final += finalDuration; s.genero = String(state.autoComposerGenre || '');
                }
              } else if ((!Number.isFinite(Number(note?.graceMs)))
                  && /(trumpet|cornet|trombone|flugel|tuba|brass|sax|clarinet|oboe|bassoon|horn|flute|piccolo|ney|nay|bagpipe|whistle|harmonica|accordion)/
                    .test(String(safeInstrumentId || '').toLowerCase())) {
                // EL VIENTO NECESITA CUERPO (2026-08-26, oído: "las trompetas no tocan como
                // un profesional, les falta aire, se quedan a medias"). A 150+ BPM una
                // corchea escrita son ~0,2 s y la articulación la recorta más — pero una
                // trompeta tarda 60-120 ms SOLO en abrir: quedaba el ataque sin la nota
                // ("quieren decir algo y no llega a sonar"). El mismo problema que curó el
                // suelo del bajo, con el remedio del instrumentista: un soplador LIGA las
                // notas cortas — cada nota respira hasta ~1,5× su valor escrito (tope 0,32 s
                // de suelo), solapando apenas con la siguiente como un legato picado real.
                // Las largas no se tocan. Knob: WIND_MIN_NOTE_SEC (def 0.32) · WIND_NOTE_BODY.
                const sueloVientoSec = Number.isFinite(Number(window.WIND_MIN_NOTE_SEC))
                  ? Math.max(0.1, Number(window.WIND_MIN_NOTE_SEC)) : 0.32;
                // SIN el tope de 1.5× lo escrito (2026-08-26, oído: "siguen ahogadas,
                // quieren tocar y no les da tiempo"): ese tope estrangulaba EXACTAMENTE
                // a las notas más cortas — un stab escrito de 0,11 s recibía 0,17 s, el
                // ataque sin la campana. El suelo es suelo: toda nota de viento no-gracia
                // dura al menos lo que la trompeta tarda en ABRIR + sonar (0,32 s). El
                // solape con la siguiente es el legato natural de un soplador; las
                // gracias (graceMs) y dead notes siguen exentas por el gate de arriba.
                finalDuration = Math.max(finalDuration, sueloVientoSec);
              }
            }

            // EL FIDDLE DE COUNTRY NO PICA: sostiene hasta la siguiente nota (ver ArcoDelViolin.lineaDeFiddle).
            const lineaDeFiddle = window.ArcoDelViolin?.lineaDeFiddle({ genero: clipGenre, pista: trackLower, banco: safeInstrumentId, nota: note, notasDelClip: midiClip.notes, paso: midiStep, pasosEscritos: noteDurSteps, stepDur, duracion: finalDuration });
            if (lineaDeFiddle) finalDuration = lineaDeFiddle.duracion;
            // El wub de dubstep dura lo escrito (medido 12-04: la puerta dejaba 0,20 s de una nota de 0,32 y al filtro no le
            // daba tiempo a abrir y cerrar): la nota la cierra su filtro, no la puerta (frase-del-wub.js).
            if (note && typeof note.palabraDelWub === 'string') finalDuration = Math.max(finalDuration, noteDurSteps * stepDur * 0.96);

            // REJILLA DE ACENTOS COMPARTIDA: la batería ya toca con el groove del género
            // (get-step-timing.js); sin esto la melodía iba recta mientras la batería
            // swingueaba → cada familia con su propio feel. Aplica el MISMO desplazamiento
            // de timing y el mismo contorno de acentos (atenuado) a lead/bajo/guitarra/keys
            // para que toda la banda acentúe junta. Ver shared-accent-grid.js.
            if (state.autoComposerEnabled && !trackIsDrumLike
              && typeof window.applySharedAccentToMelodicNote === "function") {
              const sharedAccent = window.applySharedAccentToMelodicNote(step, finalPlayTime, finalVelocity, stepDur);
              componentesTiempo.rejilla = sharedAccent.time - finalPlayTime;
              finalPlayTime = sharedAccent.time;
              finalVelocity = clamp(sharedAccent.velocity, 0.05, 1.3);
            }

            // AGÓGICA (rubato dentro de la rejilla): note.microShift son segundos (±~30ms) que
            // celta-idiom (almaAtlantica) escribe según el papel de la nota en la frase —
            // demorar la nota larga/cadencia, adelantar el adorno. Solo las notas celta lo llevan
            // (genre-scoped natural); el resto no tiene el campo → 0. Acotado para no agendar en el
            // pasado (no más de 40ms antes del tiempo del step) ni desbordar el lookahead.
            // SUB-PASO del editor (2026-08-17): el piano roll ofrece snap 1/32, media
            // celda, pero el disparo se filtra por `Math.round(startStep) === midiStep`
            // → una nota escrita en 4,5 se PINTABA entre las celdas 4 y 5 y SONABA en la
            // 5 (redondeo hacia arriba): vista y audio en desacuerdo. Ahora el editor
            // guarda startStep ENTERO + `subStep` (fracción 0..1 de paso) y aquí se
            // convierte a tiempo con el stepDur VIVO, así el desplazamiento sigue al BPM
            // en vez de quedar congelado en los segundos de cuando se editó.
            const subStepFraction = resolucionDelClip.fraccionDePaso(note, midiClip);   // subStep, o el resto del tick
            const microShift = (Number(note?.microShift) || 0)
              + (subStepFraction > 0 ? subStepFraction * stepDur : 0);
            if (microShift) {
              // Tope tardío 0.08→0.12 (r187, adornos flamencos a velocidad real): el trémolo/
              // picado colocan la 2ª nota del paso a ~medio paso (95ms; a tempo de soleá el medio
              // paso son ~110ms) — con 0.08 quedaba desigual. 0.12 sigue dentro del lookahead.
              // Techo tardío: 0,12 s para la agógica, pero al menos un paso casi entero
              // cuando el desplazamiento viene del sub-paso del editor — a tempos lentos
              // medio paso pasa de 0,12 s (a 60 BPM son 0,125 s) y el clamp fijo dejaba la
              // nota antes de donde el usuario la puso. Se agenda en el reloj de audio, así
              // que un tiempo más lejano no se pierde.
              const topeTardio = subStepFraction > 0 ? Math.max(0.12, stepDur * 0.95) : 0.12;
              const antesDeLaAgogica = finalPlayTime;
              finalPlayTime = Math.max(playTime - 0.04, Math.min(playTime + topeTardio, finalPlayTime + microShift));
              componentesTiempo.agogica = finalPlayTime - antesDeLaAgogica;
            }
            // EL ARPA DESPLIEGA EL ACORDE (11-04, «la toca como un piano»): cada cuerda un pelo después de la de abajo.
            if (window.ArpaDesplegada && midiPitchesAtStep.length > 1) {
              const retrasoDeArpa = window.ArpaDesplegada.retrasoEnElAcorde({ banco: safeInstrumentId, altura: midi, alturasDelPaso: midiPitchesAtStep,
                paso: midiStep, compas: Number(state.autoComposerBarCounter) || 0, duracionDelPaso: stepDur });
              if (retrasoDeArpa > 0) { finalPlayTime += retrasoDeArpa; finalDuration = Math.max(0.05, finalDuration - retrasoDeArpa * 0.5); }
            }
  
            // Velocity de ARTICULACIÓN para elegir la capa de sample (pp/mf/ff): la final SIN el
            // arco de loudness macro → el lead conserva su timbre brillante aunque el arreglo lo
            // baje de volumen en intro/break (fin del "fantasmal/cua cua"). El gain sigue usando
            // finalVelocity (con arco). Desacople reversible con LAYER_VEL_DECOUPLE (inlineado el 2026-10-16: siempre activo)=false.
            // TIMBRE ≠ VOLUMEN, versión completa (2026-08-04, "el bajo suena por encima de
            // todo"). El desacople anterior partía de finalVelocity (= base del paso ×
            // noteVel) y solo DES-compensaba el arco macro dividiendo. Pero la base del
            // paso trae TODOS los multiplicadores de mezcla —songShape, energía de fase,
            // gains de sección— y cerca del clímax llega a ×1.5-2.0: medido con el chivato
            // del ring, la velocity del bajo llegaba CLAVADA en el clamp 1.3 con el MIDI
            // diciendo 67-110. Resultado: la capa salía ff en 46 de 46 disparos aunque el
            // compositor hubiera escrito dinámica — la acentuación métrica del bajo era
            // invisible en el timbre.
            //
            // La capa se elige ahora por la dinámica COMPUESTA de la nota (MIDI +
            // humanización): es la interpretación. Los multiplicadores del paso son
            // MEZCLA y siguen gobernando el nivel (finalVelocity intacta). El arco de
            // frase no se pierde: applySharedPhraseArcToClipNotes lo escribe EN las
            // velocities del clip, así que llega por noteVel.
            let layerVelocity = clamp(noteDynamicsForLayer, 0.05, 1.3);
            // SUELO DE CAPA DEL BAJO (oído: "el bajo de latin suena fatal" = muestra pp débil): un
            // bajo de sample real (bass-electric/upright/tuba) que cae a la capa 'pp' suena a fantasma
            // fino, no a bajo. La velocity de ARTICULACIÓN del bajo se sube a un suelo para que SIEMPRE
            // elija la muestra con cuerpo (mf/ff) — el gain (finalVelocity) NO se toca, así que su
            // dinámica de volumen se conserva. Solo el rol bajo. Knob: window.BASS_LAYER_FLOOR (def 0.45).
            if (trackIsBassRole) {
              // 0.7 → 0.45 (2026-08-04, oído: "el bajo suena por encima de todo y desafinando,
              // como si no supiera tocar"). Este suelo era una TIRITA sobre el bug de escala de
              // la velocity de capa, que mandaba a `pp` justo las notas que querían sonar fuertes:
              // con aquello roto, forzar 0.7 era la única defensa para que el bajo no sonara a
              // fantasma. Curado el bug (pick-sample-from-bank, umbral 1.5), la tirita aprieta:
              // 0.7 × 127 = 89 cae en la capa `f` y con el arco de loudness se va a `ff`, así que
              // el bajo tocaba TODAS sus notas al máximo. Medido en ska: el reparto pasó de
              // {pp 39, ff 9} a {ff 46} — el 100 % en la capa más fuerte, ~+3 dB de nivel medio
              // (el propio banco documenta pp 0.60 → ff 0.95) y sin un ápice de dinámica. Un
              // bajista que toca todas las notas igual de fuerte es exactamente "no sabe tocar".
              //
              // 0.45 sigue impidiendo la `pp` fantasma —que es para lo que se puso— y deja que
              // los golpes flojos caigan en `p`/`mf` y los fuertes en `f`/`ff`: vuelve la
              // diferencia entre el pulso y el acento, que es lo que hace que un bajo suene tocado.
              const bassLayerFloor = Number.isFinite(Number(window.BASS_LAYER_FLOOR))
                ? Math.max(0, Math.min(1.2, Number(window.BASS_LAYER_FLOOR))) : 0.45;
              layerVelocity = Math.max(layerVelocity, bassLayerFloor);
            }
            if (/accordion/.test(String(safeInstrumentId || '').toLowerCase())) {
              const accordionLayerFloor = Number.isFinite(Number(window.ACCORDION_LAYER_FLOOR))
                ? Math.max(0, Math.min(1.2, Number(window.ACCORDION_LAYER_FLOOR))) : 0.58;
              layerVelocity = Math.max(layerVelocity, accordionLayerFloor);
            }
            // EL METAL CON GANAS (2026-08-23, oído: "las trompetas en todos los géneros parecen
            // tristes, cansadas, sin vidilla"). El banco de trompeta tiene 3 capas repartidas a
            // tercios (pp <43 · mf 43-85 · ff ≥86) y los compositores escriben el metal a 63-74:
            // NUNCA llegaba a la ff — la trompeta con brillo y filo— y a veces caía a pp (la
            // soplada). Medido en la traza del usuario: trumpet_67_mf, trumpet_75_pp…
            // No es un suelo plano (la lección del bajo: todo a ff = "no sabe tocar"), es un
            // EMPUJE proporcional más un suelo que solo tapa la pp: lo escrito a 72 → mf con
            // cuerpo, el acento a 88+ → ff. El gain no se toca: solo el TIMBRE. Jazz mantiene
            // su propio tope anti-bocina en trigger-one-shot. Knobs: BRASS_LAYER_BOOST (def
            // 1.3) y BRASS_LAYER_FLOOR (def 0.5).
            if (/(trumpet|cornet|flugel|trombone|horn|tuba|brass)/.test(String(safeInstrumentId || '').toLowerCase())
                && !trackIsBassRole) {
              // RECALIBRADO CON LOS UMBRALES REALES (2026-08-31, oído: "suena muy raro los
              // metales", y su quienSono con TODAS las muestras en `_ff`). Los bancos de
              // trombón y trompeta tienen tres capas: pp 1-42, mf 43-85, ff 86-127. Con el
              // boost en 1,3 y el suelo en 0,5, CUALQUIER nota escrita por encima de 0,53
              // aterrizaba en ff — y las velocities de brass viven en 0,7-0,9:
              //     escrito 0,60 → 99 (ff) · 0,72 → 119 (ff) · 0,85 → 140 (¡fuera de rango!)
              // O sea, la sección tocaba SIEMPRE a pleno pulmón: sin dinámica y con el
              // timbre más brillante y duro del banco. Eso es la "bocina" que ya se había
              // domado a mano en la trompeta de jazz, pero solo ahí.
              // Con 0,85 y el mismo suelo, la dinámica vuelve (el suelo sigue tapando la pp):
              //     0,30 → 63 (mf) · 0,60 → 65 (mf) · 0,72 → 78 (mf) · 0,90 → 97 (ff)
              // Los acentos suenan a acento porque el resto ya no lo es. Sigue tocando SOLO
              // el timbre: la ganancia no se toca. Knob: window.BRASS_LAYER_BOOST.
              const brassLayerBoost = Number.isFinite(Number(window.BRASS_LAYER_BOOST))
                ? Math.max(0.5, Math.min(2, Number(window.BRASS_LAYER_BOOST))) : 0.85;
              const brassLayerFloor = Number.isFinite(Number(window.BRASS_LAYER_FLOOR))
                ? Math.max(0, Math.min(1.2, Number(window.BRASS_LAYER_FLOOR))) : 0.5;
              layerVelocity = clamp(Math.max(layerVelocity * brassLayerBoost, brassLayerFloor), 0.05, 1.3);
            }
            // Nota raíz. slideFromMidi = slide 303 (acid): la voz synth desliza la
            // frecuencia desde el pitch anterior (solo las notas acid llevan el campo).
            // El wub muerde parejo (frase-del-wub.js): el acento compartido dejaba la segunda nota de cada pareja al 40 % de la primera.
            if (note && typeof note.palabraDelWub === 'string' && window.FraseDelWub) finalVelocity = Math.max(finalVelocity, window.FraseDelWub.fuerzaMinima(note.palabraDelWub));
            traceRadioActual(trackLower, finalVelocity);
            trazarArmoniaDeVoz(trackLower, midi, step);
            trazarEstirado(trackLower, finalPlayTime, finalDuration, stepDur);
            triggerInstrumentOneShotAt(midi, finalPlayTime, finalDuration, finalVelocity, {
              stable: true,
              instrumentId: safeInstrumentId,
              trackId,
              articulation: window.SueltaDeCuerda?.palmaDeLaNota({ pista: trackId, genero: state.autoComposerGenre, paso: absoluteStep, pasosEscritos: noteDurSteps, seccion: state.autoComposerMacroPhase }),   // el chug apagado (suelta-de-cuerda.js)
              duracionDeAtaque: lineaDeFiddle?.duracionDeAtaque,
              // PAN POR NOTA (proceso-de-techno.js): la nota escrita trae su sitio en el estéreo como
              // desplazamiento sobre el paneo del canal. Knob: window.PAN_POR_NOTA = false.
              // La imagen de la nota se CENTRA: sumada al paneo de rol entero (±0,3-0,4) quedaba cargada a un
              // lado (sonda 09-16, talea 7: −0,9…0,3). Del rol solo se conserva un tercio, como color.
              trackPan: (window.PAN_POR_NOTA !== false && Number.isFinite(Number(note?.panEspacial)))
                ? (((window.__panPorNotaStats || (window.__panPorNotaStats = { notas: 0 })).notas += 1),
                  clamp(Number(note.panEspacial) + mixPan * 0.33, -1, 1)) : mixPan,
              trackVolume: volumenDeVoz,
              trackFilter: mixFilter,
              // `bendDesde` (guitar-bends.js) es RELATIVO y se resuelve aquí, con el pitch que
              // suena: un pliegue de octava posterior al refresco dejaba el absoluto rancio.
              slideFromMidi: (Number.isFinite(Number(note?.bendDesde)) && Number(note.bendDesde) !== 0)
                ? Math.max(24, midi + Number(note.bendDesde))
                : (Number(note?.slideFromMidi) || 0),
              // Bend de blues: la nota se ataca en su sitio y SUBE mientras suena.
              bendUpCents: Number(note?.bendUpCents) || 0,
              // Roll / treble del fiddle celta (celta-idiom): lo ejecuta el sampler dentro de la misma arcada.
              adornoArco: (note && note.adornoArco && typeof note.adornoArco === 'object') ? note.adornoArco : null,
              // Caída / subida al soltar del último golpe de la sección de metales (seccion-de-metales.js).
              remate: (note && (note.remate === 'caida' || note.remate === 'subida')) ? note.remate : null,
              arcada: (note && (note.arcada === 'ligada' || note.arcada === 'nueva')) ? note.arcada : null,
              // El colchón que la cara declara tenido no pasa por la puerta de articulación de la emoción (trigger-one-shot).
              colchonTenido: PISTAS_DE_SOSTEN_LIGADO.test(trackLower) && esColchonTenidoDeLaCara(String(state.autoComposerGenre || '').toLowerCase()),
              palabraDelWub: (note && typeof note.palabraDelWub === 'string') ? note.palabraDelWub : null,   // cómo abre y cierra el filtro del wub de dubstep (frase-del-wub.js)
              acento303: (note && typeof note.acento303 === 'boolean') ? note.acento303 : null,   // la fila de acentos de la 303 (acento-303.js)
              martilloEscrito: note?.martillo === true,   // el martillo del 2 y el 4 de industrial (percusion-de-genero.js) pasa la última puerta
              // Cuánto se movió la nota respecto a su paso (groove, humanización, agógica): lo lee resumenTiempos.
              desfaseRejillaMs: Math.round((finalPlayTime - playTime) * 1000),
              componentesTiempoMs: {
                humanizador: Math.round(componentesTiempo.humanizador * 1000),
                rejilla: Math.round(componentesTiempo.rejilla * 1000),
                agogica: Math.round(componentesTiempo.agogica * 1000),
              },
              deadNote: note?.deadNote === true,   // → banco de ghost notes reales (Karoryfer)
              layerVelocity,
              vibrato: vibratoParaNota,   // vibrato por género del humanizador (solo solista)
            });
  
          });
          if (canAppendSinglePowerFifth) {
            const lowestNote = notesAtStep.find((note) => Math.max(0, Math.min(127, Math.round(Number(note?.pitch) || 60))) === lowestMidiAtStep) || notesAtStep[0];
            const baseVelocity = clamp((Number(lowestNote?.velocity) || 100) / 127, 0.05, 1.25);
            const baseDurationSteps = Math.max(1, Math.round(resolucionDelClip.duracionEnPasos(lowestNote, midiClip) || 1));
            const baseDurationSec = (typeof window.noteSecondsFromSteps === 'function')
              ? window.noteSecondsFromSteps(baseDurationSteps, { stepDur, techoDuro: 2.8 })
              : Math.max(0.12, Math.min(1.4, stepDur * baseDurationSteps));
            const fifthVelocity = clamp(velocity * baseVelocity * 0.9, 0.05, 1.1);
            // Mismo desacople timbre/loudness que la raíz: sin esto la quinta caía a la muestra 'pp'
            // en pasajes suaves mientras la raíz sonaba brillante → timbre PARTIDO dentro del acorde.
            const fifthLayerVel = (!(macroArcLoudnessMul > 0))
              ? fifthVelocity : clamp(fifthVelocity / macroArcLoudnessMul, 0.05, 1.1);
            if (DEBUG_PERF_LOGGING) perfLog("PowerChord ADD", `root=${lowestMidiAtStep}, fifth=${lowestMidiAtStep + 7}, voices=${activeInstrumentVoiceCount}/${runtimeMaxInstrumentVoices}`);
            triggerInstrumentOneShotAt(lowestMidiAtStep + 7 + fueraDeLaVoz, playTime + 0.01, baseDurationSec, fifthVelocity, {
              stable: true,
              instrumentId: safeInstrumentId,
              trackId,
              trackPan: mixPan,
              trackVolume: volumenDeVoz,
              trackFilter: mixFilter,
              layerVelocity: fifthLayerVel,
            });
          }
          return;
        }
      }
      // Si hay clip MIDI pero no hay notas en este step, NO generar notas automáticas.
      // Se anota: es la salida NORMAL y masiva (un track se visita en los 16 pasos del
      // compás y su clip tiene 4-11 notas), y sin verla es imposible distinguirla de un
      // descarte real al leer `trigger` vs `actual` en el panel de radio.
      if (hasMidiClipActive) { traceRadioSalida(trackLower, 'paso-sin-nota'); return; }
    }
  
    // Solo generar notas automáticas si:
    // 1. NO hay clip MIDI activo (para no duplicar las notas del clip)
    // 2. HAY un clip activo no-muted para este step (para no sonar en tracks vacíos)
    // FIX: Si no hay clip activo en este step, NO generar notas automáticas
    // EL GRAVE DELEGADO NO SUENA DOS VECES (2026-09-06, traza del móvil en hardtechno:
    // `bass:95/93 · actual 249`; reproducido en el PC: patrón de bass 168 golpes + bass_synth
    // 310 notas en 20 s, solo en radio; en directo 153). En directo el clip VACÍO de `bass`
    // frena el patrón unas líneas más arriba; en radio ese clip no siempre está ahí y el
    // patrón de pasos entra ENCIMA de la línea compuesta de bass_synth. Perseguir a quien
    // resiembra el patrón (respaldo, banco, presets) ya costó dos arreglos; se corta en la
    // fuente: si el grave está delegado y el receptor tiene notas en este compás, el paso de
    // `bass` calla y lo firma. Knob de vuelta: BASS_PATRON_CALLA_SI_DELEGADO (inlineado el 2026-10-16: siempre activo)=false.
    if ((trackLower === 'bass')
      && typeof window.elGraveLoLlevaElSintetico === 'function' && window.elGraveLoLlevaElSintetico('bass')
      && Number.isFinite(absoluteStep)) {
      const clipReceptor = getActiveArrangementClipForTrack('bass_synth', absoluteStep);
      const midiReceptor = clipReceptor && ((window.state && window.state.midiClips) || window.midiClips || {})[clipReceptor.midiClipId];
      if (midiReceptor && Array.isArray(midiReceptor.notes) && midiReceptor.notes.length) {
        traceRadioSalida(trackLower, 'grave-delegado-a-bass_synth');
        return;
      }
    }

    const hasActiveClipForAutoGen = (activeClip && !activeClip.muted) || backingGrooveActivo;
  
    if (typeof DEBUG_PERF_LOGGING !== 'undefined' && DEBUG_PERF_LOGGING
      && /(guitar|gtr)/.test(trackLower) && step === 0) {
      console.log(`[GuitarTrack] ${trackId}: useInstrumentSynth=${useInstrumentSynth}, hasMidiClip=${hasMidiClipActive}, hasClip=${hasActiveClipForAutoGen}, inst=${safeInstrumentId}`);
    }
  
    const allowLegacyPatternDrivenMelody = ["instrument", "theremin", "sawblade"].includes(trackLower);

    if (useInstrumentSynth && !hasMidiClipActive && hasActiveClipForAutoGen && typeof triggerInstrumentOneShotAt === "function") {
      // Las pistas melódicas del arrangement no deben inventar notas "por patrón"
      // solo porque exista un clip activo. Si no hay notas MIDI reales, eso se oye
      // como samples sueltos o melodía fantasma. Mantenemos el fallback únicamente
      // para las pistas legacy del secuenciador.
      if (!allowLegacyPatternDrivenMelody) { traceRadioSalida(trackLower, 'sin-midi-clip-y-no-legacy'); return; }
      // Clips del AutoDJ: el ÚNICO escritor es el barrido (refresh-managed-clip-midi);
      // un clip managed vacío es silencio compuesto, NUNCA auto-melodía por patrón
      // (era el tintineo continuo de "instrument" en ingravidez).
      // EXCEPCIÓN DEL GRAVE DELEGADO (bajo mudo en trance/techno/house…, cazado 07-29 con
      // el usuario: BassAudit "⚠ MUDO", quienSono sin una sola voz de bajo y un espía
      // confirmando CERO llamadas a triggerBass pese a tener patrón ♪···♪···♪···♪···,
      // canal a 0.65 y bus a 0.76).
      // En los géneros cuyo mapa trae `bass_synth` y NO `bass`, refresh-managed-clip-midi
      // VACÍA a propósito el clip MIDI de bajo (elGraveLoLlevaElSintetico) porque da por
      // hecho que el grave lo tocará el sintetizador del secuenciador. Pero aquí un clip
      // managed vacío se interpreta como "silencio compuesto" y se corta ANTES de llegar a
      // esa ruta de patrón. Dos decisiones razonables por separado que, juntas, dejaban el
      // bajo mudo en toda la electrónica: ni MIDI ni sintetizador.
      // Para el bajo delegado, un clip vacío NO es silencio compuesto: es la señal de que
      // toca el otro camino. Se deja caer.
      const graveDelegadoAlSintetico = /^bass/.test(trackLower)
        && typeof window.elGraveLoLlevaElSintetico === 'function'
        && window.elGraveLoLlevaElSintetico(trackLower);
      if (window.esClipDelMotor(activeClip) && !graveDelegadoAlSintetico) { traceRadioSalida(trackLower, 'managed-vacio'); return; }
      const midi = getArrangementInstrumentMidi(trackId, safeInstrumentId, step);
      // FIX: Ignorar silencios (null) en los patrones melódicos
      if (midi === null || midi === undefined) return;
      // Nota sin clip MIDI (patrón puro): dura poco más de su paso. El suelo fijo de 0.18 s
      // la estiraba a más del DOBLE de su paso por encima de 140 BPM — notas de patrón
      // pisándose entre ellas en todo el electrónico rápido.
      const pasosDeNota = trackLower.includes("bass") ? 1.4 : 1.1;
      const duration = (typeof window.noteSecondsFromSteps === 'function')
        ? window.noteSecondsFromSteps(pasosDeNota, { stepDur, sueloFijo: 0.18, techoDuro: 1.6 })
        : Math.max(0.18, Math.min(1.2, stepDur * pasosDeNota));
  
      // NUEVO: Soporte para acordes - si midi es array, tocar múltiples notas con strum
      if (Array.isArray(midi)) {
        if (typeof DEBUG_PERF_LOGGING !== 'undefined' && DEBUG_PERF_LOGGING
          && (!triggerArrangementTrackStep._lastChordLog || (performance.now() - triggerArrangementTrackStep._lastChordLog) > 3000)) {
          console.log(`[Chord Debug] track=${trackId}, chord=[${midi.join(',')}], inst=${safeInstrumentId}`);
          triggerArrangementTrackStep._lastChordLog = performance.now();
        }
  
        const chordGenre = String(state.autoComposerGenre || "mixed").toLowerCase();
        const chordBpm = Number(state.bpm) || 120;
  
        // Humanizar strum delay basado en género
        let strumDelay = 0.012; // Default 12ms
        if (typeof getHumanizationProfile === "function") {
          const profile = getHumanizationProfile(chordGenre);
          // Géneros más relajados tienen strum más lento
          strumDelay = 0.008 + (profile.timingJitter || 0.01) * 0.5;
        }
  
        const chordVelocity = clamp(velocity * 0.85, 0.05, 1.1);
        midi.forEach((note, idx) => {
          if (!Number.isFinite(note)) return;
  
          // Humanizar cada nota del acorde
          let noteTime = playTime + (idx * strumDelay);
          let noteVel = chordVelocity * (1 - idx * 0.05);
          let noteDur = duration * 0.9;
  
          if (typeof humanizeMelodyVelocity === "function") {
            noteVel = humanizeMelodyVelocity(noteVel, step, chordGenre, { bpm: chordBpm });
          }
          if (typeof humanizeMelodyDuration === "function") {
            noteDur = humanizeMelodyDuration(noteDur, step, chordGenre, { nextNoteExists: idx < midi.length - 1 });
          }
  
          const chordGainVel = clamp(noteVel, 0.05, 1.2);
          // Desacople timbre/loudness también en el ACOMPAÑAMIENTO (acordes/teclas/guitarra
          // rítmica): sin esto, pads y acordes caían a la muestra 'pp' soplada en intro/break =
          // el mismo "fantasmal/cua cua" del lead, pero en las voces de fondo.
          const chordLayerVel = (!(macroArcLoudnessMul > 0))
            ? chordGainVel : clamp(chordGainVel / macroArcLoudnessMul, 0.05, 1.2);
          // PUNTO CIEGO DE TELEMETRÍA (2026-08-26): esta rama disparaba SIN el chivato de
          // radio — cualquier pista que toque por acordes (strings/pad de dnb…) salía en
          // la sonda como "trigger N → actual 0 @0.00" SONANDO. Falsa acusación de muda.
          traceRadioActual(trackLower, chordGainVel);
          triggerInstrumentOneShotAt(note, noteTime, noteDur, chordGainVel, {
            stable: true,
            instrumentId: safeInstrumentId,
            trackId,
            trackPan: mixPan,
            trackVolume: volumenDeVoz,
            trackFilter: mixFilter,
            layerVelocity: chordLayerVel,
          });
        });
        return;
      }
  
      // Nota simple con humanización expresiva
      const currentGenre = String(state.autoComposerGenre || "mixed").toLowerCase();
      const currentBpm = Number(state.bpm) || 120;
  
      // Aplicar humanización si está disponible
      let finalPlayTime = playTime;
      let finalVelocity = clamp(velocity, 0.05, 1.2);
      let finalDuration = duration;
  
      if (typeof humanizeMelodyNote === "function") {
        const humanized = humanizeMelodyNote(
          { midi, time: playTime, duration, velocity },
          step,
          currentGenre,
          { bpm: currentBpm, phrasePosition: step, phraseLength: 16 }
        );
        finalPlayTime = humanized.time;
        finalVelocity = clamp(humanized.velocity, 0.05, 1.2);
        finalDuration = humanized.duration;
      }
  
      // Mismo desacople timbre/loudness que la ruta de clips: la capa de sample se elige con la
      // velocity SIN el arco macro (timbre brillante en pasajes suaves), el gain con finalVelocity.
      const layerVelocitySimple = (!(macroArcLoudnessMul > 0))
        ? finalVelocity
        : clamp(finalVelocity / macroArcLoudnessMul, 0.05, 1.2);
      triggerInstrumentOneShotAt(midi, finalPlayTime, finalDuration, finalVelocity, {
        stable: true,
        instrumentId: safeInstrumentId,
        trackId,
        trackPan: mixPan,
        trackVolume: volumenDeVoz,
        trackFilter: mixFilter,
        layerVelocity: layerVelocitySimple,
      });
      return;
    }
  
    // FIX: Incluir isAssignedBassInstrument para que bass con instrumento tipo sub/bass/808 entre aquí
    if (!hasAssignedInstrument || isAssignedDrumInstrument || isAssignedBassInstrument || backingGrooveActivo) {
      // FIX: Aplicar mixVolume a los drums para balance consistente con instrumentos
      // CERO ES CERO (2026-08-01, EL fallo recurrente del usuario — el CLAMP que
      // resucita silencios): este Math.max era un suelo de MEZCLA — con la mezcla de
      // drums bajada a 0 por un gobernador o el usuario, los triggers seguían sonando
      // a 0.1 sí o sí. El suelo es para valores POSITIVOS pequeños (anti-inaudible);
      // el cero es intención de silencio y se respeta (y se ahorra la voz, que era el
      // motivo original de estos pisos: CPU quemada en golpes que no se oían).
      if (mixVolume <= 0.001) return;
      const drumMixVolume = Math.max(0.1, mixVolume);
  
      if (trackLower === "kick" || trackLower.includes("kick")) {
        // Obtener velocidad por step (ghost notes)
        const kickVelocityMul = velocidadDePaso(state.patternVelocities?.kick?.[step] ?? 1);
        // Piso BAJO (0.15) solo anti-silencio: el suelo de 0.7 de antes se sumaba al
        // suelo de sección de schedule-note.js:87 (doble piso) y aplastaba el contorno
        // de ghost notes (mul 0.4-0.5) y la caída dinámica de intro/breakdown. Un piso
        // bajo deja pasar la dinámica pero evita kicks inaudibles.
        const kickVelBase = velocity * kickVelocityMul * drumMixVolume;
        if (kickVelBase <= 0.001) return;   // cero es cero (ver arriba)
        const adjustedKickVelocity = Math.max(0.15, kickVelBase);
        traceRadioActual('kick', adjustedKickVelocity);
        triggerKick(audioCtx, channels?.kick?.input || masterBus || audioCtx.destination, playTime, adjustedKickVelocity);
        return;
      }
      if (trackLower === "snare" || trackLower.includes("snare")) {
        // Obtener velocidad por step (ghost notes)
        let snareVelocityMul = velocidadDePaso(state.patternVelocities?.snare?.[step] ?? 1);
        // BACKBEAT FUERTE, RELLENO SUAVE (2026-08-08, oído: "el snare sigue machacando
        // los géneros"). Un batería no pega igual a todos los golpes: los tiempos 2 y 4
        // llevan el peso y lo de en medio es relleno. Aquí todos los golpes del patrón
        // salían con la misma velocity, y en los géneros con caja densa eso suma hasta
        // igualar al bombo — medido con la sonda de energía: soul −0,8 dB y bossanova
        // +0,1 dB respecto al kick, cuando techno (que suena bien) está a −6,9. No es
        // que sobren golpes —una bossa lleva caja sincopada de verdad— es que todos
        // pegan igual de fuerte.
        // Solo afecta a los golpes FUERA de 2 y 4, y solo en géneros de caja densa; el
        // rock ya trae backbeat limpio de dos golpes y no entra aquí. Knob:
        const patronCaja = state.patterns?.snare;
          const golpesEnCompas = Array.isArray(patronCaja)
            ? patronCaja.slice(0, 16).filter(Boolean).length : 0;
          const pasoEnCompas = ((step % 16) + 16) % 16;
          const esBackbeat = pasoEnCompas === 4 || pasoEnCompas === 12;
          // El redoble no es relleno: es el golpe que hay que oír, y además sumaba para pasar de 4 y apagarse a sí mismo.
          const esDelRedoble = window.__pasosPrestadosPorFill?.some((prestado) => prestado.track === 'snare' && prestado.step === pasoEnCompas && prestado.valorNuevo);
          if (golpesEnCompas >= 4 && !esBackbeat && !esDelRedoble) {
            const relieve = Number.isFinite(Number(window.SNARE_RELIEVE_MUL))
              ? Number(window.SNARE_RELIEVE_MUL) : 0.55;
            snareVelocityMul *= relieve;
          }
        // Piso BAJO (0.12) solo anti-silencio (ver kick): el 0.65 de antes era un
        // segundo suelo que mataba ghost notes y la dinámica de sección.
        const snareVelBase = velocity * snareVelocityMul * drumMixVolume;
        if (snareVelBase <= 0.001) return;   // cero es cero (ver arriba)
        const adjustedSnareVelocity = Math.max(0.12, snareVelBase);
        const isRimshot = Boolean(state.snareRimshot?.[step]);
        traceRadioActual('snare', adjustedSnareVelocity);
        // FLAM (2026-08-22, manos de baterista): la nota de gracia 25 ms antes del golpe
        // principal, a media fuerza — el backbeat del compás de entrada de sección PESA. Lo
        // marca composeBar en state.snareFlamSteps; aquí solo se añade la gracia.
        if (state.snareFlamSteps?.[step] && state.autoComposerBandSection) {
          triggerSnare(audioCtx, channels?.snare?.input || masterBus || audioCtx.destination,
            Math.max(audioCtx.currentTime, playTime - 0.025), Math.max(0.12, adjustedSnareVelocity * 0.5), { rimshot: isRimshot });
          if (window.__traceVoices) { const f = window.__flamStats || (window.__flamStats = { flams: 0 }); f.flams += 1; }
        }
        triggerSnare(audioCtx, channels?.snare?.input || masterBus || audioCtx.destination, playTime, adjustedSnareVelocity, { rimshot: isRimshot });
        return;
      }
      if (trackLower === "hihat" || trackLower.includes("hat")) {
        // Obtener velocidad por step (ghost notes) y openness
        const stepVelocityMul = velocidadDePaso(state.patternVelocities?.hihat?.[step] ?? 1);
        // Usar openness manual si está definido, sino usar perfil de género automático
        const manualOpenness = state.hihatOpenness?.[step];
        const genreOpenness = typeof getHihatOpennessForStep === "function" ? getHihatOpennessForStep(step) : 0.3;
        const hihatOpennessValue = manualOpenness !== undefined ? manualOpenness : genreOpenness;
        const adjustedVelocity = velocity * stepVelocityMul * drumMixVolume * (hihatOpennessValue > 0.5 && /^(goa|psytrance)$/.test(String(state.autoComposerGenre || '').toLowerCase()) ? 1.25 : 1);   // el abierto de goa y psytrance, un poco más (12-11, «sube un poco el charles abierto en goa… haz lo mismo con psytrance»: quedaba al nivel del clic del bombo; +1,9 dB, y con la 909 pasa a la capa fuerte: unos +4)
        traceRadioActual('hihat', adjustedVelocity);
        triggerHat(audioCtx, channels?.hihat?.input || masterBus || audioCtx.destination, playTime, adjustedVelocity, hihatOpennessValue);
        return;
      }
      if (trackLower === "clap" || trackLower.includes("clap")) {
        // Obtener velocidad por step (ghost notes)
        const clapVelocityMul = velocidadDePaso(state.patternVelocities?.clap?.[step] ?? 1);
        // PISO ANTI-SILENCIO (2026-07-28), el mismo que ya tenían kick, snare y bass. El
        // clap era el ÚNICO de la familia sin él, y se notaba en la telemetría de radio del
        // usuario: `clap:57@0.00` en hard techno y `clap:3@0.00` en celta — el paso está
        // ACTIVO (por eso se dispara) pero su velocity efectiva es 0, así que se creaba la
        // voz, se gastaba la CPU y no sonaba nada. En móvil eso es doblemente caro.
        //
        // Si el patrón marca el paso, la intención es que suene: el piso lo garantiza sin
        // tocar la dinámica del resto (0.12 es casi inaudible, solo evita el cero).
        const clapVelBase = velocity * clapVelocityMul * drumMixVolume;
        if (clapVelBase <= 0.001) return;   // cero es cero (ver arriba)
        const adjustedClapVelocity = Math.max(0.12, clapVelBase);
        traceRadioActual('clap', adjustedClapVelocity);
        triggerClap(audioCtx, channels?.clap?.input || masterBus || audioCtx.destination, playTime, adjustedClapVelocity);
        return;
      }
      if (trackLower === "bass" || trackLower.includes("bass")) {
        // Obtener velocidad por step (ghost notes)
        const bassVelocityMul = velocidadDePaso(state.patternVelocities?.bass?.[step] ?? 1);
        // Piso BAJO (0.12) solo anti-silencio (ver kick): el 0.65 de antes era un
        // segundo suelo que mataba el contorno dinámico del bajo.
        const bassVelBase = velocity * bassVelocityMul * drumMixVolume;
        if (bassVelBase <= 0.001) return;   // cero es cero (ver arriba)
        const adjustedBassVelocity = Math.max(0.12, bassVelBase);
        // Con el nombre REAL de la pista: con 'bass' fijo, bass_synth salía "disparado y sin llegar"
        // en la traza (y bass con más llegadas que disparos), y el bajo duplicado no se veía.
        traceRadioActual(trackLower, adjustedBassVelocity);
        triggerBass(audioCtx, channels?.bass?.input || masterBus || audioCtx.destination, playTime, step, adjustedBassVelocity);
        return;
      }
    }
  
    // FIX: Fallback final - Solo disparar si hay clip activo (consistente con hasActiveClipForAutoGen)
    if (!activeClip || activeClip.muted) {
      traceRadioSalida(trackLower, activeClip ? 'clip-muted-final' : 'sin-clip-activo');
      return; // No hay clip activo, no disparar sonido
    }
  
    if (typeof triggerInstrumentOneShotAt === "function") {
      const midi = getArrangementInstrumentMidi(trackId, safeInstrumentId || trackId, step);
      const fallbackGainVel = clamp(velocity, 0.05, 1.2);
      const fallbackLayerVel = (!(macroArcLoudnessMul > 0))
        ? fallbackGainVel : clamp(fallbackGainVel / macroArcLoudnessMul, 0.05, 1.2);
      // TRAZA DE RADIO también en la ruta MELÓDICA (07-25, "solo se escucha percusión,
      // los sintes se cortan"): `actual` solo se anotaba en kick/snare/hihat/clap/bass,
      // así que en el volcado del móvil los sintes salían SIN dato y era imposible
      // distinguir "no se dispara" de "se dispara y no suena".
      traceRadioActual(trackLower, fallbackGainVel);
      triggerInstrumentOneShotAt(midi, playTime, Math.max(0.2, stepDur * 1.2), fallbackGainVel, {
        stable: true,
        layerVelocity: fallbackLayerVel,
        // Antes de caer al 'lead' genérico, preferir el instrumento que el GÉNERO
        // mapea para esta pista: el perc melódico de industrial (ruta MIDI de
        // INDUSTRIAL_PERC_LAYER) llegaba aquí con safeInstrumentId vacío (la pista
        // es drum-like y el gating saltaba el mapeo) → sonaba un 'lead' melódico
        // en vez del banco metal-perc REAL ya cacheado ("industrial turbio").
        instrumentId: safeInstrumentId || explicitGenreTrackInst || "lead",
        trackId,
        trackPan: mixPan,
        trackVolume: volumenDeVoz,
        trackFilter: mixFilter,
      });
      return;
    }
  
    traceRadioActual(trackLower, velocity);
    triggerTrackSound(trackId, playTime, velocity, { type: "synth", decay: Math.max(0.18, stepDur * 1.1) });
  }

  // El azar de lo que suena, por PISTA (azar-de-audio.js): así un golpe de caja tira lo mismo se
  // oiga la caja sola o con toda la banda.
  window.triggerArrangementTrackStep = function triggerArrangementTrackStepConAzarDePista(trackId, ...resto) {
    if (!window.AzarDeAudio || typeof window.AzarDeAudio.enPista !== 'function') return triggerArrangementTrackStep(trackId, ...resto);
    return window.AzarDeAudio.enPista(trackId, () => triggerArrangementTrackStep(trackId, ...resto));
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerArrangementTrackStep cargado');
})();
