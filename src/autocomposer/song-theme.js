/**
 * MOTOR DE TEMA (dramaturgia) — F1-F4 completas (docs/historico/planes-cumplidos/DISENO-MOTOR-TEMA.md).
 *
 * Captura el tema de la canción (contorno 4-8 intervalos + ritmo real de un
 * compás fuerte del lead) y lo hace VOLVER por fases: exposición (groove),
 * fragmentación ascendente (build), apoteosis aumentada + cita cruzada del
 * bajo (peak), eco aislado (break) y recuerdo (outro) — audible solo en los
 * géneros de SONG_THEME_GENRES (pilotos+familias), con presupuesto
 * anti-machaque (D4) y todo registrado en el trace (layerEvents).
 *
 * Dos superficies, cada una donde el dato ES fiable:
 *  - CAPTURA: window.observeSongThemeLeadClip, llamado desde el punto único
 *    donde refresh-managed-clip-midi ESCRIBE la frase final del lead (leer el
 *    clip activo desde el gancho de ciclo era una carrera perdida: en la
 *    frontera los clips están vacíos y la siembra varía por run).
 *  - PLAN: window.applySongThemeShadow, una vez por ciclo desde run-bar (la
 *    fase macro y el compás bastan; no necesita clips).
 *
 * OJO nombres: ya existe window.SONG_THEME (reinserción literal de cabeza de
 * estribillo, state.autoComposerSongTheme) — es OTRA cosa y sigue viva. Este
 * motor usa SONG_THEME_SHADOW (F1) y usará SONG_THEME_ENGINE (F2+, audible).
 *
 * Determinista a propósito (sin Math.random): el mismo material produce el
 * mismo plan → verificable en headless. Ciclo de vida: window.resetSongTheme()
 * en la frontera de canción (junto al reinicio del motivo en reroll-song-variation).
 */
(function () {
  'use strict';

  // Tratamiento por fase (D3) + presupuesto por fase (D4).
  const TRATAMIENTOS = {
    intro: { transformacion: 'anticipo-cabeza', porSeccion: 1 },
    groove: { transformacion: 'exposicion', porSeccion: 1, esporadicas: { transformacion: 'secuencia', cadaBars: 8 } },
    build: { transformacion: 'fragmentacion-ascendente', porSeccion: 3 },
    peak: { transformacion: 'apoteosis-aumentada', porSeccion: 2, citaCruzada: true },
    break: { transformacion: 'eco-aislado', porSeccion: 1 },
    final: { transformacion: 'apoteosis-aumentada', porSeccion: 2 },
    outro: { transformacion: 'recuerdo-aumentado', porSeccion: 1 },
  };

  let tema = null;              // { deltas, dursRel, startsRel, dursSteps, anchoBars, capturadoEnBar, genero }
  let apariciones = [];         // [{ bar, fase, transformacion, modo:'shadow'|'audible' }]
  let contadorFase = {};        // fase → apariciones planificadas en la fase actual
  let faseAnterior = '';
  let ultimoBarConTema = -10;
  let capturaCerrada = false;   // llegó el peak sin tema → la canción va SIN tema (D8)
  // Presupuesto AUDIBLE (F2) separado del shadow: lo gasta la inyección real.
  // Clave = fase + índice de ciclo macro → "1×/sección" aunque las fases recurran.
  let contadorAudible = {};
  let ultimoBarAudible = -10;
  let introAnticipoHecho = false;   // la intro ya gastó sus citas del tema anterior en esta canción
  let citasDeIntro = 0;             // cuántas veces la ha citado (INTRO_CITA_AUDIBLE permite dos)
  let ultimoBarCitaIntro = -99;     // compás de la última cita: la segunda espera 4 compases
  const compasesCitadosEnIntro = new Set();   // si se regenera el clip de uno, la cita se reescribe

  const STEPS = () => window.STEPS || 16;

  // Fase macro de UN COMPÁS por el perfil PURO (mismo patrón que SECTION_FILLS en
  // run-bar): los clips se escriben POR ADELANTADO, así que la fase "actual" al
  // escribir no es la fase en la que SONARÁ el compás — puntuar con la del destino.
  function faseDeCompas(barAbsoluto) {
    const faseEscritura = String(window.state?.autoComposerMacroPhase || '').toLowerCase();
    // RELOJ CANÓNICO (bug puro-vs-efectivo, auditoría 07-23): la fase del compás destino se
    // calculaba con el total PURO (64-96) y base absoluta cuando lo vivo es el ciclo EFECTIVO
    // (~40) con base songStartStep → el tema se atribuía a fases equivocadas (la apoteosis del
    // peak caía en un break real). getAutoComposerPhaseAtBar replica la matemática de la fase viva.
    if (typeof window.getAutoComposerPhaseAtBar === 'function') {
      const fase = window.getAutoComposerPhaseAtBar(barAbsoluto);
      if (fase && fase.key) return fase.key;
    }
    if (typeof window.getAutoComposerMacroTotalBars !== 'function'
        || typeof window.getAutoComposerMacroPhaseProfile !== 'function') return faseEscritura;
    const totalBars = Math.max(1, Number(window.getAutoComposerMacroTotalBars()) || 1);
    const perfil = window.getAutoComposerMacroPhaseProfile();
    if (!Array.isArray(perfil) || perfil.length < 2) return faseEscritura;
    const progreso = (((barAbsoluto % totalBars) + totalBars) % totalBars) / totalBars;
    const segmento = perfil.find((s) => progreso >= s.start && progreso < s.end) || perfil[perfil.length - 1];
    return String(segmento.key || faseEscritura).toLowerCase();
  }

  // TODO EL TEMA SE CUENTA EN EL COMPÁS DE LA CANCIÓN (2026-12-25). Quien escribe un clip da su `startBar`, que es local a la
  // ventana del arreglo y vuelve a 0 al agotarla; el plan (clímax, tema pedido), la captura de la partitura y el cabezal van
  // en el transporte. Medido en sesiones de 300 compases: la apoteosis planificada sonaba en la primera canción y en
  // ninguna de las siguientes, porque ningún clip local contenía el compás del clímax. Se convierte una vez, al entrar.
  function compasDeLaCancionQueToca(compasDelArreglo) {
    const local = Math.max(0, Math.round(Number(compasDelArreglo) || 0));
    const alMusical = window.UtilesDeClipMidi && window.UtilesDeClipMidi.compasMusicalDelClip;
    return typeof alMusical === 'function' ? alMusical({ startBar: local }) : local;
  }
  // El cupo es por fase y por vuelta de la forma, y la vuelta se cuenta desde el arranque de ESTA canción: contada desde el
  // compás 0 de la sesión, la frontera caía a mitad de la segunda canción y le daba el cupo dos veces.
  function claveDeLaSeccion(fase, compasMusical, compasesDeLaForma) {
    const arranque = Number(window.getAutoComposerCycleClock?.()?.startBar) || 0;
    return fase + '@' + Math.floor(Math.max(0, compasMusical - arranque) / compasesDeLaForma);
  }

  // ¿La pista está APAGADA por el plan de capas en la sección donde caerá ese compás? Capturar
  // ahí es quedarse con un tema que nunca sonó; inyectar ahí es gastar cupo en silencio
  // (medido en pop: captura en el compás 20 con el lead vetado en intro y groove).
  function pistaVetadaEn(barAbsoluto, trackId) {
    if (!trackId || typeof window.getSectionLayerPlanRow !== 'function') return false;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    // La sección que consulta el GATE (SectionGate/SectionLayerPlan) es la del contexto de
    // arreglo para ese compás, no la fase macro: en pop, el compás 22 es 'verse' (lead off)
    // para el gate aunque la fase ya diga build. Se pregunta con el mismo reloj que él.
    let seccion = null;
    try {
      const ctx = typeof window.getArrangementContextForStep === 'function'
        ? window.getArrangementContextForStep(Math.max(0, barAbsoluto) * STEPS()) : null;
      seccion = ctx && ctx.section && ctx.section.name ? String(ctx.section.name)
        : (ctx && ctx.plan && ctx.plan.sections && Number.isFinite(Number(ctx.sectionIndex))
          ? String((ctx.plan.sections[ctx.sectionIndex] || {}).name || '') : null);
    } catch (_e) { seccion = null; }
    const fila = window.getSectionLayerPlanRow(genero, seccion || faseDeCompas(barAbsoluto));
    return !!(fila && Array.isArray(fila.off) && fila.off.includes(trackId));
  }

  // CUPO QUE SOLO CUENTA LO QUE SUENA (2026-09-07, sonda: 8 de 11 inyecciones de una canción de
  // pop iban a clips que la siembra del arreglo SUSTITUYÓ después por clips nuevos — la
  // re-exposición se escribía perfecta y moría con su clip, y el contador por fase ya estaba
  // gastado). Cada inyección se apunta con el id del clip; cuenta para el cupo si ese clip
  // sigue vivo o si su compás ya pasó (sonó y el clip se evictó). Una inyección perdida
  // libera su cupo y se vuelve a hacer en el clip que la reemplazó.
  let inyeccionesRegistradas = {};   // claveSeccion → [{ bar, clipId, transformacion }]
  function compasDelPlayhead() {
    const st = window.state || {};
    const paso = Number.isFinite(Number(st.autoComposerTransportAbsoluteStep)) ? Number(st.autoComposerTransportAbsoluteStep) : (Number(st.playbackStepCounter) || 0);
    return Math.floor(paso / STEPS());
  }
  function inyeccionSigueContando(registro) {
    if (registro.bar <= compasDelPlayhead()) return true;        // ya sonó
    const clips = window.midiClips;
    const clip = clips && registro.clipId ? clips[registro.clipId] : null;
    if (!clip) return false;                                      // el clip murió
    // El clip puede seguir vivo y haber sido REESCRITO por dentro (frescura, decoradores):
    // si las notas del tema ya no están donde se pusieron, la inyección se perdió igual.
    if (!Array.isArray(registro.huella) || !registro.huella.length || !Array.isArray(clip.notes)) return true;
    // LA OCTAVA NO ES PERDER LA CITA (2026-10-27, espiado en balkan y pop): la cadena de acabado mueve el clip de
    // octava después de inyectar (atril, registro, pliegue bajo el techo) y la huella comparaba la altura EXACTA:
    // toda cita se daba por perdida, se liberaba el cupo y se repetía hasta el tope de reintentos. Medido: el final
    // de balkan llevaba 4 citas seguidas (cupo 2) —ocho compases del mismo motivo de dos—, y el pico de pop otras 4.
    const presentes = registro.huella.filter(([st, pc]) => clip.notes.some((n) => Number(n.startStep) === st
      && Math.abs(Math.round(Number(n.pitch)) - pc) % 12 === 0)).length;
    return presentes >= Math.ceil(registro.huella.length * 0.75);
  }
  // ¿LA VOZ QUE CANTA REESCRIBE ESTE COMPÁS? (2026-10-27). En verso y estribillo de pop, rock, soul, country… la voz
  // (voz-que-canta.js, pasada 45) canta el período entero de la partitura y sustituye lo que hubiera en la pista:
  // la cita del tema escrita aquí nunca llegaba a sonar, la huella la daba por perdida y se reintentaba (pop: cuatro
  // apoteosis en el pico, todas pisadas). El tema que canta la voz es el mismo material (compases 0-1 de la misma
  // partitura), así que no se pierde la identidad: se deja de escribir donde no se va a oír.
  function laVozCantaAqui(barAbsoluto, trackId) {
    const voz = window.VozQueCanta;
    if (!voz || typeof voz.cantaEnCompas !== 'function') return false;
    try { return voz.cantaEnCompas(String(window.state?.autoComposerGenre || ''), barAbsoluto, trackId) === true; }
    catch (e) { window.RedDeFallos?.avisar(e, 'SongTheme.laVozCantaAqui'); return false; }
  }
  // TOPE DE REINTENTOS: una inyección perdida se repite, pero no infinitamente — si el clip
  // se reescribe por dentro cada vez, insistir llena la sección de citas (medido: celtic
  // re-exponía cinco veces). Cupo vivo, con un máximo de intentos = cupo + 2.
  function cupoGastado(claveSeccion, tope) {
    const lista = inyeccionesRegistradas[claveSeccion] || [];
    const vivas = lista.filter(inyeccionSigueContando).length;
    const intentos = lista.length;
    return Number.isFinite(tope) ? Math.max(vivas, intentos - 2) : vivas;
  }
  function registrarInyeccion(claveSeccion, barAbs, midiClip, transformacion, notasInyectadas) {
    const huella = Array.isArray(notasInyectadas)
      ? notasInyectadas.slice(0, 4).map((n) => [Number(n.startStep), Number(n.pitch)]) : [];
    (inyeccionesRegistradas[claveSeccion] = inyeccionesRegistradas[claveSeccion] || [])
      .push({ bar: barAbs, clipId: midiClip && midiClip.id, transformacion, huella });
  }
  function reexposicionViva() {
    const intentos = Object.values(inyeccionesRegistradas).reduce((n, l) => n + l.filter((r) => r.transformacion === 'reexposicion').length, 0);
    if (intentos >= 2) return true;   // dos intentos como mucho: si el clip se reescribe cada vez, se deja estar
    return Object.values(inyeccionesRegistradas).some((l) => l.some((r) => r.transformacion === 'reexposicion' && inyeccionSigueContando(r)));
  }

  // SELLO DE PROTECCIÓN (2026-09-07): el clip que lleva una cita del tema queda marcado con sus
  // ventanas de pasos y la canción/género. refresh-managed-clip-midi lo respeta como respeta
  // ThemeReprise y GanchoDeSeccion: ni la frescura lo regenera ni el gancho lo pisa. Caduca al
  // cambiar de canción o de género (el clip se recicla para otra música).
  function sellarClipConTema(midiClip, desde, hasta, transformacion) {
    if (!midiClip) return;
    const sello = midiClip.__songThemeProtegido && Number(midiClip.__songThemeProtegido.cancion) === (Number(window.state?.autoComposerSongCounter) || 0)
      ? midiClip.__songThemeProtegido
      : { cancion: Number(window.state?.autoComposerSongCounter) || 0, genero: String(window.state?.autoComposerGenre || ''), ventanas: [] };
    sello.ventanas.push([desde, hasta, transformacion]);
    midiClip.__songThemeProtegido = sello;
  }

  function totalBarsMacro() {
    // Ciclo EFECTIVO si el reloj canónico está publicado (mismo fix que faseDeCompas).
    if (typeof window.getAutoComposerCycleClock === 'function') {
      const clock = window.getAutoComposerCycleClock();
      if (clock && Number.isFinite(clock.totalBars) && clock.totalBars > 0) return clock.totalBars;
    }
    return (typeof window.getAutoComposerMacroTotalBars === 'function')
      ? Math.max(1, Number(window.getAutoComposerMacroTotalBars()) || 32) : 32;
  }

  // GANCHO RÍTMICO (2026-08-25). Medido con tema-clips-lead-headless: techno y minimal
  // dan CERO capturas con las dos portadoras posibles — su material no tiene contorno
  // melódico PORQUE EL GÉNERO NO LO QUIERE (el acorde de dub techno es color, el stab de
  // minimal es escasez). Pero su memorabilidad existe y es RÍTMICA: lo que se recuerda de
  // un tema de club es DÓNDE cae el stab, no qué dibuja. El tema ya guarda su ritmo
  // (startsRel/dursSteps) y todas las transformaciones lo respetan, así que basta un
  // criterio de dignidad alternativo: en estos géneros, una ventana PLANA vale como tema
  // si su patrón de ataques es distintivo — al menos dos interválicas de ataque distintas
  // (no un metrónomo) y al menos un ataque sincopado (fuera del pulso de negra). La
  // fragmentación toca la célula, la apoteosis la aumenta a medio tiempo, el eco deja UN
  // golpe solo en el break y la cita del bajo pone ese ritmo en la raíz — puro big beat.
  // LA FAMILIA PSY ENTRA AQUÍ (2026-09-05, medido). El eval de dramaturgía daba goa 0 de 3
  // corridas con tema y psytrance 1 de 3, y el censo de captura dijo por qué: de las ventanas
  // que goa llega a ofrecer, la mayoría se caen por RANGO CORTO — su lead se mueve dentro de
  // menos de una quinta. El criterio melódico (rango ≥ quinta + un paso conjunto) está escrito
  // para música de canción; la célula de goa/psytrance es estrecha A PROPÓSITO, igual que el
  // stab de minimal, y lo que se recuerda de ella es su ritmo y su repetición, no su dibujo.
  // Acid entra por hermandad de idioma aunque hoy capture bien: su 303 es el mismo caso y
  // depende de que la ventana buena caiga en la fase buena.
  const GENEROS_TEMA_RITMICO = new Set(['techno', 'minimal', 'hardtechno', 'gabber', 'industrial',
    'goa', 'psytrance', 'acid']);
  function esCandidatoRitmico(notas) {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (!GENEROS_TEMA_RITMICO.has(genero)) return false;
    if (!notas || notas.length < 4 || notas.length > 8) return false;
    const inicios = notas.map((n) => Math.round(Number(n.startStep) || 0)).sort((a, b) => a - b);
    const intervalos = new Set();
    for (let i = 1; i < inicios.length; i += 1) intervalos.add(inicios[i] - inicios[i - 1]);
    if (intervalos.size < 2) return false;                       // metrónomo: sin firma
    const sincopados = inicios.filter((paso) => (paso % 4) !== 0).length;
    return sincopados >= 1;                                       // algo fuera del pulso
  }

  /**
   * POR QUÉ se rechazó una ventana. Solo para el censo: no decide nada, replica los
   * mismos cortes que esCandidatoDigno para poder contarlos por separado.
   *
   * Nació el 2026-09-05: el eval de dramaturgía decía `motivo{activo:false inyect:0}` en
   * goa (0 de 3 corridas) y psytrance (1 de 3), y `__songThemeStats` solo contaba los
   * rechazos de la INYECCIÓN — del lado de la CAPTURA no había ningún número, así que no
   * se podía saber si el lead no valía, si no llegaba, o si se caía por el filtro de fase.
   */
  function motivoDeRechazo(notas) {
    if (!notas || notas.length < 4) return 'pocasNotas';
    if (notas.length > 8) return 'demasiadasNotas';
    const pitches = notas.map((n) => Number(n.pitch)).filter(Number.isFinite);
    if (pitches.length !== notas.length) return 'pitchNoFinito';
    if (Math.max(...pitches) - Math.min(...pitches) < 7) return 'rangoCorto';
    for (let i = 1; i < pitches.length; i += 1) {
      const d = Math.abs(pitches[i] - pitches[i - 1]);
      if (d === 1 || d === 2) return null;
    }
    return 'sinPasoConjunto';
  }

  function censoDeCaptura() {
    return window.__songThemeStats || (window.__songThemeStats = {
      llamadas: 0, sinTema: 0, faseFuera: 0, presupuesto: 0, sinHueco: 0, inyectadas: 0,
    });
  }

  // Heurística de captura (D8-riesgo "tema débil"): 4-8 notas, rango ≥ quinta,
  // al menos un paso conjunto (|delta| 1-2). Si no, mejor sin tema que con uno malo.
  function esCandidatoDigno(notas) {
    if (!notas || notas.length < 4 || notas.length > 8) return false;
    const pitches = notas.map((n) => Number(n.pitch)).filter(Number.isFinite);
    if (pitches.length !== notas.length) return false;
    const rango = Math.max(...pitches) - Math.min(...pitches);
    if (rango < 7) return false;
    for (let i = 1; i < pitches.length; i += 1) {
      const d = Math.abs(pitches[i] - pitches[i - 1]);
      if (d === 1 || d === 2) return true;
    }
    return false;
  }

  // Una línea DENSA (arpegio de trance: 12-16 notas/compás) no cabe en un tema de
  // 4-8 notas, pero su ESQUELETO sí — las notas de pulso fuerte son como se canta
  // un hook denso. `paso` = rejilla del esqueleto: negras primero; si el de negras
  // sale estático (psy: la negra cae siempre en la misma nota del rodillo), el de
  // CORCHEAS (primeras 8 = célula de medio compás) aún puede tener contorno digno.
  function esqueleto(notas, paso) {
    const fuertes = notas.filter((n) => (Number(n.startStep) % paso) === 0);
    return fuertes.slice(0, 8);
  }

  function capturar(notas, barAbsoluto, ventanaDesde, anchoBars) {
    const pitches = notas.map((n) => Number(n.pitch));
    const deltas = [];
    for (let i = 1; i < pitches.length; i += 1) deltas.push(pitches[i] - pitches[i - 1]);
    // LA OCTAVA FALSA NO ENTRA EN EL TEMA (2026-10-18, tientos: el tema citaba Mi♭-Fa3-Mi♭, una séptima abajo y otra
    // arriba). El lead que se captura ya trae los pliegues de registro de quien lo escribió: la escala que baja hasta
    // el suelo de la ventana sube su siguiente paso una octava, y ese salto quedaba guardado en los deltas y volvía en
    // CADA cita del tema. Una séptima o una novena que a una octava es un paso de uno o dos semitonos es eso, un paso
    // desplazado: se guarda como paso. Las sextas y las octavas, que sí son saltos melódicos, se quedan.
    // Knob: window.TEMA_SIN_OCTAVA_FALSA = false.
    if (window.TEMA_SIN_OCTAVA_FALSA !== false) {
      for (let i = 0; i < deltas.length; i += 1) {
        const tamano = Math.abs(deltas[i]);
        if (tamano === 10 || tamano === 11 || tamano === 13 || tamano === 14) deltas[i] -= Math.sign(deltas[i]) * 12;
      }
    }
    const durBase = Math.max(1, Number(notas[0].durationSteps) || 1);
    tema = {
      deltas,
      dursRel: notas.map((n) => +(Math.max(1, Number(n.durationSteps) || 1) / durBase).toFixed(2)),
      // Ritmo REAL para el render audible (F2): onsets relativos a la ventana y
      // duraciones en steps — sin esto la reinserción tendría que inventarse el ritmo.
      startsRel: notas.map((n) => Math.max(0, Math.round(Number(n.startStep)) - ventanaDesde)),
      dursSteps: notas.map((n) => Math.max(1, Math.round(Number(n.durationSteps) || 1))),
      anchoBars: Math.max(1, Number(anchoBars) || 1),
      capturadoEnBar: barAbsoluto,
      // Primera altura REAL: la identidad se ancla a ella, no a la tónica (ver renderizarTema).
      primerPitch: Math.round(pitches[0]),
      keyShiftCaptura: Number(window.state?.autoComposerKeyShift) || 0,
      genero: (window.state && window.state.autoComposerGenre) || null,
    };
    apariciones.push({ bar: barAbsoluto, fase: 'captura', transformacion: 'captura', modo: 'shadow' });
    if (window.AutoDJCompositionTrace?.recordLayerEvents) {
      window.AutoDJCompositionTrace.recordLayerEvents('SongThemeCapture', 1, {});
    }
  }

  // ADOPCIÓN EXTERNA (F1-bis, auditoría 07-23 "tres sistemas de tema no se conocen"): la CABEZA
  // DEL ESTRIBILLO (lo que el slot literal captura y la reprise redespliega — lo que el oyente
  // registra como EL gancho) se ofrece al motor F1-F4. Si groove/build no dieron un motivo digno,
  // el motor adopta la cabeza → fragmentación (build), apoteosis (peak) y cita del bajo trabajan
  // EL MISMO material que vuelve en la reprise: una sola identidad temática por canción.
  // Primero-gana: si groove ya capturó, se respeta (no pisar).
  // EL TEMA ESCRITO PRIMERO (2026-09-08, modo autor 1b). Hasta hoy el tema se CAPTURABA del lead
  // (la mejor frase que pasara por ahí). En modo autor se escribe antes de componer y todo lo demás
  // —retornos, apoteosis del clímax, cita del bajo, recuerdo del outro— sale de él. Notación:
  //   { grados: [0, 2, 4, 5, 4, 2, 0], ritmo: [2,2,2,2,2,2,4], compases: 1..2 }
  //   o texto: "0 2 4 5 / 7 5 4 2"  (grados de la escala viva, relativos a la tónica; '/' separa
  //   compases; sufijo :n = duración en pasos, p. ej. "0:4 2 4 5:6"; '-' = silencio de un paso).
  // Se adopta como si se hubiera capturado en el compás dado, con identidad (primerPitch) en la
  // octava del lead. Una vez escrito, la captura automática no lo pisa.
  function escribirSongTheme(spec, barAbsoluto) {
    if (!spec) return false;
    let grados = []; let ritmo = []; let compases = null;
    if (typeof spec === 'string') {
      let paso = 0; let compasActual = 0;
      for (const trozo of spec.split('/')) {
        compasActual += 1;
        for (const token of trozo.trim().split(/\s+/).filter(Boolean)) {
          const [g, d] = token.split(':');
          const dur = Math.max(1, Math.round(Number(d) || 2));
          if (g === '-' ) { paso += dur; continue; }
          const grado = Number(g); if (!Number.isFinite(grado)) continue;
          grados.push(grado); ritmo.push([paso, dur]); paso += dur;
        }
        paso = compasActual * STEPS();
      }
      compases = compasActual;
    } else if (typeof spec === 'object') {
      grados = (Array.isArray(spec.grados) ? spec.grados : []).map(Number).filter(Number.isFinite);
      const durs = Array.isArray(spec.ritmo) ? spec.ritmo.map((x) => Math.max(1, Math.round(Number(x) || 2))) : grados.map(() => 2);
      let paso = 0; ritmo = grados.map((_, i) => { const r = [paso, durs[i] || 2]; paso += durs[i] || 2; return r; });
      compases = Number(spec.compases) || null;
    }
    if (grados.length < 3) return false;
    // LA ESCALA, EN UNA OCTAVA (2026-12-03, espiado en medieval: el tema «La3 La4 Sol4 La4» de la partitura 0 −1 −2 −1). Con
    // una escala fija, getAutoComposerScaleIntervals devuelve DOS octavas (0…24, quince notas) y aquí la octava del grado
    // se contaba con ese largo: el grado −1 daba la vuelta a la última nota de la lista (24) y, bajada una octava, salía
    // UNA OCTAVA ARRIBA de la tónica en vez de un grado por debajo. Todo tema que bajara de su primera nota nacía con un
    // salto de octava que no estaba escrito, y la exposición, el retorno y el recuerdo lo repetían.
    const escalaViva = (typeof window.getAutoComposerScaleIntervals === 'function' && window.getAutoComposerScaleIntervals(null)) || [0, 2, 4, 5, 7, 9, 11];
    const intervalos = [...new Set(escalaViva.map((semitonos) => ((Math.round(Number(semitonos)) % 12) + 12) % 12))].sort((a, b) => a - b);
    const tonica = window.KeyModulation.tonicaViva() + 12;   // keyShiftCaptura y primerPitch, en el mismo tono
    const aPitch = (grado) => {
      const n = intervalos.length; const oct = Math.floor(grado / n); const idx = ((grado % n) + n) % n;
      return tonica + oct * 12 + Number(intervalos[idx] || 0);
    };
    const notas = grados.map((g, i) => ({ pitch: aPitch(g), startStep: ritmo[i][0], durationSteps: ritmo[i][1] })).slice(0, 8);
    const fin = Math.max(...notas.map((n) => n.startStep + n.durationSteps));
    const anchoBars = Math.max(1, Math.min(2, compases || Math.ceil(fin / STEPS())));
    capturar(notas, Math.max(0, Math.round(Number(barAbsoluto) || 0)), 0, anchoBars);
    tema.escrito = true;   // el del autor: la captura automática ya no lo pisa, y él sí pisa a la automática
    apariciones.push({ bar: Math.round(Number(barAbsoluto) || 0), fase: 'autor', transformacion: 'tema-escrito', modo: 'shadow' });
    if (window.__songThemeStats) window.__songThemeStats.escritos = (window.__songThemeStats.escritos || 0) + 1;
    return true;
  }
  window.escribirSongTheme = escribirSongTheme;

  // EL TEMA ES EL DE LA PARTITURA (2026-10-07, fase E1 del plan de compositores). Había siete motores de
  // motivo que no se conocían, y este capturaba el suyo del lead: la mejor frase que pasara por ahí. Mientras,
  // PartituraDeCancion ya había ESCRITO un tema para la canción (motivo, respuesta, secuencia, ápice,
  // cadencia) que solo citaba el período del solista, y solo en build/peak. Ahora el motivo y la respuesta
  // de la partitura (sus dos primeros compases) se adoptan como tema de la canción al nacer el plan: la
  // exposición, la fragmentación, la apoteosis, la cita del bajo y el recuerdo trabajan EL MISMO material
  // que el período canta en las secciones fuertes. Una sola identidad temática por canción.
  // No entra: si el autor escribió su tema (manda él), si el motor de tema está apagado para el género, ni
  // en los géneros de tema RÍTMICO (techno, minimal, psy…: lo que se recuerda es dónde cae el stab, y un
  // tema melódico se lo pisaría). Knob: window.TEMA_DE_LA_PARTITURA = false (vuelve la captura del lead).
  function adoptarTemaDeLaPartitura(barAbsoluto) {
    if (window.TEMA_DE_LA_PARTITURA === false) return false;
    if (tema && tema.escrito) return false;
    if (!audibleActivo()) return false;
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (GENEROS_TEMA_RITMICO.has(genero)) return false;
    const partitura = window.PartituraDeCancion && typeof window.PartituraDeCancion.actual === 'function' ? window.PartituraDeCancion.actual() : null;
    // Si el estribillo de esta canción apuesta el salto de octava, aquí se adopta el tema SIN la apuesta: el salto es
    // del estribillo cantado. La fragmentación y la secuencia de la subida, trabajando un motivo con una octava dentro,
    // sacaban arpegios de dos octavas en un compás (pop synthpop, 12-17: 54 62 71 74 76 74 71 66 57 66 74 76 78).
    const temaDeLaPartitura = partitura && partitura.tema ? partitura.tema : null;
    const compases = temaDeLaPartitura && Array.isArray(temaDeLaPartitura.compasesSinApuesta) ? temaDeLaPartitura.compasesSinApuesta
      : (temaDeLaPartitura && Array.isArray(temaDeLaPartitura.compases) ? temaDeLaPartitura.compases : null);
    if (!compases || compases.length < 2) return false;
    const notas = compases[0].map((nota) => ({ ...nota }))
      .concat(compases[1].map((nota) => ({ ...nota, paso: nota.paso + STEPS() })))
      .filter((nota) => Number.isFinite(nota.grado) && Number.isFinite(nota.paso));
    if (notas.length < 3) return false;
    // escribirSongTheme encadena las duraciones: cada nota dura hasta que ataca la siguiente, para que los
    // ataques queden donde la partitura los puso (los silencios internos se convierten en nota tenida).
    const ritmo = notas.map((nota, indice) => Math.max(1, indice + 1 < notas.length ? notas[indice + 1].paso - nota.paso : Number(nota.dur) || 4));
    const adoptado = escribirSongTheme({ grados: notas.map((nota) => nota.grado), ritmo, compases: 2 }, barAbsoluto);
    if (adoptado && tema) tema.dePartitura = true;
    return adoptado;
  }
  window.adoptarTemaDeLaPartitura = adoptarTemaDeLaPartitura;
  /** ¿Se adoptaría como tema el de la partitura en `genero`? Las mismas puertas, para el tema del oyente: que
   *  su frase espere a un género que la cante en vez de gastarse en un techno (src/sesion/tema-del-oyente.js). */
  adoptarTemaDeLaPartitura.cabeEnElGenero = (genero) => {
    const clave = String(genero || '').toLowerCase();
    if (window.TEMA_DE_LA_PARTITURA === false || GENEROS_TEMA_RITMICO.has(clave)) return false;
    return audibleActivo();   // mira el género que suena, que es para el que se compone la partitura
  };
  /** ¿Es `genero` de tema RÍTMICO y el motor de tema está vivo en él? Ahí los golpes del oyente son el tema. */
  adoptarTemaDeLaPartitura.temaRitmicoEnElGenero = (genero) => GENEROS_TEMA_RITMICO.has(String(genero || '').toLowerCase()) && audibleActivo();

  /** SUITE (2026-09-08): el tema del movimiento anterior ES el de este. Se trata como escrito en el
   *  compás 0: la captura automática no lo pisa y todas las citas, la apoteosis y el recuerdo salen de él. */
  function heredarSongTheme(temaPrevio, meta = {}) {
    if (!temaPrevio || !Array.isArray(temaPrevio.deltas) || temaPrevio.deltas.length < 2) return false;
    tema = { ...temaPrevio, capturadoEnBar: 0, escrito: true, heredado: true, movimiento: meta.movimiento || null,
      keyShiftCaptura: Number(window.state?.autoComposerKeyShift) || 0 };
    capturaCerrada = true;
    apariciones.push({ bar: 0, fase: 'suite', transformacion: 'tema-heredado', modo: 'shadow' });
    if (window.__songThemeStats) window.__songThemeStats.heredados = (window.__songThemeStats.heredados || 0) + 1;
    return true;
  }
  window.heredarSongTheme = heredarSongTheme;

  function adoptarTemaExterno(notas, meta = {}) {
    if (tema || capturaCerrada) return false;
    if (!Array.isArray(notas) || notas.length < 3) return false;
    const ordenadas = notas
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => Number(a.startStep) - Number(b.startStep))
      .slice(0, 8);
    if (!esCandidatoDigno(ordenadas)) return false;
    const desde = Math.min(...ordenadas.map((n) => Math.round(Number(n.startStep) || 0)));
    const anchoBars = Math.max(1, Math.ceil(
      (Math.max(...ordenadas.map((n) => Math.round(Number(n.startStep) || 0) + (Number(n.durationSteps) || 1))) - desde) / STEPS()));
    const compasDeCaptura = compasDeLaCancionQueToca(meta.startBar);
    capturar(ordenadas, compasDeCaptura, desde, Math.min(2, anchoBars));
    apariciones.push({ bar: compasDeCaptura, fase: 'chorus', transformacion: 'adopcion-estribillo', modo: 'shadow' });
    return true;
  }
  window.adoptSongThemeFromChorus = adoptarTemaExterno;

  // EL TEMA ES UNA LÍNEA (2026-12-03, espiado en medieval estampie: tema «Sol Fa Re Fa+Do Fa»). El lead que se observa ya
  // trae la segunda voz del organum (la misma nota a la quinta, más floja), y la captura ordenaba todas las notas por
  // ataque y guardaba los intervalos entre unas y otras: el salto de la voz principal a su doblaje quedaba como parte
  // del tema y volvía en cada cita. De cada golpe se queda la nota que más suena (a igual fuerza, la de abajo: el canto).
  function unaVozPorGolpe(ordenadas) {
    const porGolpe = new Map();
    for (const nota of ordenadas) {
      const golpe = Math.round(Number(nota.startStep) || 0);
      const elegida = porGolpe.get(golpe);
      const fuerza = Number(nota.velocity) || 0;
      const fuerzaElegida = elegida ? Number(elegida.velocity) || 0 : -1;
      if (!elegida || fuerza > fuerzaElegida || (fuerza === fuerzaElegida && Number(nota.pitch) < Number(elegida.pitch))) porGolpe.set(golpe, nota);
    }
    return porGolpe.size === ordenadas.length ? ordenadas : ordenadas.filter((nota) => porGolpe.get(Math.round(Number(nota.startStep) || 0)) === nota);
  }

  // CAPTURA — llamado por refresh-managed-clip-midi con la frase FINAL del lead
  // (tras folds/AABB/arco) recién escrita. notas: startStep RELATIVO al clip.
  function observeSongThemeLeadClip(notas, meta = {}) {
    if (tema || capturaCerrada) return;
    if (!Array.isArray(notas) || notas.length < 4) return;
    // DOS RELOJES, NO UNO (2026-07-30). Aquí había dos gates sobre
    // `state.autoComposerMacroPhase` —la fase del transporte EN EL INSTANTE DE ESCRIBIR— y el
    // primero además CERRABA la captura de la canción entera. Pero esta función corre cuando
    // se ESCRIBE el clip, y los clips se escriben POR ADELANTADO: la fase del transporte no
    // dice nada de dónde va a sonar ese material. El bucle de abajo ya lo sabe y filtra por
    // la fase del COMPÁS DESTINO (`faseDeCompas`), con ese mismo razonamiento escrito al lado.
    //
    // La consecuencia era una carrera: cualquier refresco del lead que cayera mientras el
    // transporte estaba en peak cerraba la captura para toda la canción, aunque ese clip
    // fuera material de groove y tuviera candidatos de sobra. Medido sobre los snapshots
    // reales, blues tenía 5 ventanas dignas de 12, hiphop 2 de 17 y asiandub 2 de 23 — o sea
    // que el material valía y aun así salían "SIN-MOTIVO". Que le tocara a unos géneros y no
    // a otros era solo cuestión de con qué frecuencia se reescribe su lead.
    //
    // El cierre "llegó el peak sin candidato digno = canción sin tema" SIGUE EXISTIENDO, en
    // el sitio que tiene el reloj bueno: el tick por compás de aplicarSongThemeShadow, que
    // mira la fase que se está OYENDO. Aquí basta con no estorbar.
    const startBar = compasDeLaCancionQueToca(meta.startBar);
    const durationBars = Math.max(1, Math.round(Number(meta.durationBars) || 1));
    const ordenadas = unaVozPorGolpe(notas
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => Number(a.startStep) - Number(b.startStep)));
    // Ventanas de 1 compás primero (tema compacto); de 2 después (reels/hooks
    // idiomáticos de 2 compases). La primera digna gana — determinista.
    const censo = censoDeCaptura();
    censo.capturaLlamadas = (censo.capturaLlamadas || 0) + 1;
    for (const anchoBars of [1, 2]) {
      for (let barIdx = 0; barIdx + anchoBars <= durationBars; barIdx += 1) {
        // El tema nace de material que SUENA en groove/build — fase del compás
        // destino por perfil puro (los clips se escriben por adelantado).
        const faseCompas = faseDeCompas(startBar + barIdx);
        censo.capturaVentanas = (censo.capturaVentanas || 0) + 1;
        // + peak (2026-09-07): en pop/soul/funk el plan apaga el lead en groove y build; su
        // primera frase real es el estribillo, y ESA es la que hay que capturar.
        if (faseCompas !== 'groove' && faseCompas !== 'build' && faseCompas !== 'peak') {
          censo.capturaFaseFuera = (censo.capturaFaseFuera || 0) + 1;
          continue;
        }
        if (pistaVetadaEn(startBar + barIdx, meta.trackId)) {
          censo.capturaPistaVetada = (censo.capturaPistaVetada || 0) + 1;
          continue;
        }
        const desde = barIdx * STEPS();
        const hasta = desde + anchoBars * STEPS();
        const ventana = ordenadas.filter((n) => Number(n.startStep) >= desde && Number(n.startStep) < hasta);
        if (esCandidatoDigno(ventana)) { capturar(ventana, startBar + barIdx, desde, anchoBars); return; }
        if (esCandidatoRitmico(ventana)) { capturar(ventana, startBar + barIdx, desde, anchoBars); return; }
        const porQue = motivoDeRechazo(ventana);
        if (porQue) censo['captura_' + porQue] = (censo['captura_' + porQue] || 0) + 1;
        if (ventana.length > 8) {
          const pasoNegra = Math.max(1, Math.round(STEPS() / 4));
          for (const paso of [pasoNegra, Math.max(1, pasoNegra / 2)]) {
            const reducida = esqueleto(ventana, paso);
            if (esCandidatoDigno(reducida)) { capturar(reducida, startBar + barIdx, desde, anchoBars); return; }
            if (esCandidatoRitmico(reducida)) { capturar(reducida, startBar + barIdx, desde, anchoBars); return; }
            const porQueEsq = motivoDeRechazo(reducida);
            if (porQueEsq) censo['esqueleto_' + porQueEsq] = (censo['esqueleto_' + porQueEsq] || 0) + 1;
          }
        }
      }
    }
  }

  // ¿La inyección AUDIBLE está activa para el género actual? (D7 + F4 → cobertura amplia)
  // El tema se CAPTURA del propio lead del género (idiomático por construcción) y la
  // captura RECHAZA leads pobres (1 nota/stab: esCandidatoDigno), así que la inyección es
  // segura en cualquier género MELÓDICO. Modelo de EXCLUSIÓN: ON por defecto salvo los
  // atmosféricos/drone (dramaturgia propia: ghost phrase, oleadas) y el virtual 'mixed'
  // (rota de género). SONG_THEME_ENGINE=true fuerza todos, =false apaga todo (shadow puro);
  // SONG_THEME_GENRES=[...] sobreescribe con lista de INCLUSIÓN para calibrar de oído.
  const GENEROS_SIN_TEMA = new Set([
    'newage', 'chillout', 'lofi', 'ingravidez', 'sueno', 'orbita', // atmósfera/drone (ambient salió el 2026-09-01: rama propia con knob más abajo)
    'mixed',                                                                    // virtual (rota de género)
  ]);
  function audibleActivo() {
    if (window.SONG_THEME_ENGINE === false) return false;
    if (window.SONG_THEME_ENGINE === true) return true;
    const genero = String(window.state?.autoComposerGenre || '');
    if (Array.isArray(window.SONG_THEME_GENRES)) return window.SONG_THEME_GENRES.includes(genero);
    // ÓRBITA SÍ LLEVA TEMA (2026-07-29, "órbita no parece tener narrativa, intención,
    // variación… que te eleve y te saque de órbita"). La exclusión de arriba es por GÉNERO
    // y órbita es `ingravidez` con bandera, así que heredaba una decisión tomada para música
    // ambiental — pero órbita no es ambiental: tiene pulso, oleada y drop. Justo le faltaba
    // esto: el tema que se expone, se fragmenta y vuelve en APOTEOSIS es la narrativa que
    // hace que una canción vaya A ALGÚN SITIO en vez de flotar.
    // Sueño e ingravidez pura siguen fuera: ahí flotar ES el objetivo.
    if (genero === 'ingravidez' && typeof window.isIngravidezOrbitaMode === 'function'
      && window.isIngravidezOrbitaMode()) return true;   // (knob ORBITA_SONG_THEME inlinado el 2026-10-17: dos meses y medio)
    // AMBIENT SÍ LLEVA TEMA (2026-09-01, mismo camino que órbita): medido en corpus
    // fresco (dramaturgia: share del líder 0,25 · tema inyect 0 · SIN-PROTAGONISTA) y
    // verificado en vivo que la CAPTURA funciona (compás 44) y solo este gate la
    // silenciaba. Un protagonista mínimo —una célula que aparece y vuelve— es la
    // narrativa que separa ambient de un salvapantallas; la dosis la ponen los gates
    // del propio motor (presupuesto por fase, nunca consecutivo) sobre material ralo.
    // Newage/chillout/lofi/sueño siguen fuera: ahí flotar sigue siendo el objetivo.
    if (genero === 'ambient') return true;   // (knob AMBIENT_SONG_THEME inlinado el 2026-10-17: mes y medio)
    return !GENEROS_SIN_TEMA.has(genero);
  }

  // RENDER: tema → notas reales para el compás elegido del clip, según VARIANTE:
  //   exposicion/recuerdo  — tema completo (factor 1 / aumentado ×2, suave)
  //   fragmentacion (F3)   — la CABEZA (3 notas) repetida en secuencia ascendente
  //   apoteosis (F3)       — tema completo aumentado en registro ALTO (subida +12)
  // Ancla: raíz del acorde del compás PLEGADA al registro de las notas existentes
  // (que ya pasaron por los folds de tesitura) → ni chillón ni fuera del banco;
  // la subida de la apoteosis se TECHA en el máximo que el material ya toca (+2).
  // Cada pitch del paseo de deltas se cuantiza a la escala VIVA del género
  // (lección decoración-sin-snap = disonancia).
  // IDENTIDAD (2026-09-07, "la historia no tiene protagonista"): exposición, retorno literal
  // y recuerdo deben ser LAS MISMAS NOTAS cada vez. Con la base en la raíz del acorde de cada
  // compás, dos exposiciones seguidas salían transpuestas distintas (medido en pop: 77… y
  // 79…), y con la base en el registro alto del clímax el tema (+14 st de recorrido) chocaba
  // con el techo del banco y el pliegue lo aplanaba en una misma nota repetida. Para estas
  // variantes la base es la TÓNICA de la canción en una octava en la que quepa el recorrido
  // entero bajo el techo, y la primera exposición la fija para el resto de la canción
  // (si la canción moduló, se corrige por la diferencia de keyShift).
  // (Extraída de renderizarTema por el guardián de tamaño de función.)
  // Lo más alto que el tema puede tocar: la ventana del banco (o la que publicó el pliegue) y, sin ventana, el material.
  function techoDeIdentidad(meta, registroMax) {
    const ventanaPub = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[String(meta.trackId || '').toLowerCase()];
    const techoFuente = (Array.isArray(meta.registroVentana) && Number.isFinite(Number(meta.registroVentana[1]))) ? meta.registroVentana
      : (Array.isArray(ventanaPub) && Number.isFinite(Number(ventanaPub[1])) ? ventanaPub : null);
    return techoFuente ? Number(techoFuente[1]) : Math.min(96, registroMax + 2);
  }

  // LA APOTEOSIS SUBE ENTERA O NO SUBE (el +12 de la variante se sumaba antes de la base de identidad, que lo pisaba:
  // la apoteosis planificada sonaba en la octava de siempre). Si la cima del tema pasaría el techo, se queda en su
  // octava: subirla igual haría que el pliegue la doblase nota a nota y rompería el contorno (el aplastamiento del 09-07).
  function subidaQueCabe(base, subida, techo) {
    let acumulado = 0; let cima = 0;
    for (const delta of tema.deltas) { acumulado += delta; cima = Math.max(cima, acumulado); }
    return base + subida + cima <= techo ? subida : 0;
  }

  function baseDeIdentidad(meta, registroMediana, registroMax, pitchesExistentes, tonica) {
    const techoIdentidad = techoDeIdentidad(meta, registroMax);
    const keyShiftAhora = Number(window.state?.autoComposerKeyShift) || 0;
    // La OCTAVA se decide en cada cita según la ventana de registro vigente (el contraste de
    // registro por sección desplaza la ventana del lead en peak/final): un tema fijado en la
    // octava del groove caía bajo la ventana del final y el pliegue lo rompía nota a nota
    // (medido en rock: 57,57,57,59,62 → 69,69,69,59,62). La identidad es clase de altura +
    // contorno; la octava sigue al registro. La modulación (keyShift) se sigue igual.
    // Desde la CAPTURA, que es el tono de primerPitch: medido desde la primera cita, un tema capturado antes de modular
    // y citado por primera vez después sonaba en la tonalidad vieja el resto de la canción.
    const desplazamientoModulacion = keyShiftAhora - (Number(tema.keyShiftCaptura) || 0);
    {
      // La octava se elige para que el RECORRIDO ENTERO quepa en la tesitura probada del
      // clip [grave−2, agudo+2]: un tema descendente (−7, −5…) colgado del registro medio
      // caía bajo el suelo del banco y el pliegue de registro lo subía nota a nota — el
      // contorno salía invertido y aplanado en el techo (medido: 72,77,84,84,84 en vez de
      // 72,65,68,63,61). Se prueban tres octavas y gana la que deja menos notas fuera.
      // La tesitura manda la del BANCO (meta.registroVentana, la misma que aplica el pliegue
      // final): con la del clip, un tema grave en un violín [72,96] salía plegado nota a nota
      // (+12 unas, +24 otras) y el contorno se rompía (medido en classical: 62,57,59 → 74,81,83).
      // Ventana: la del meta (banco) o, si no hay banco cargado, la EFECTIVA que el pliegue
      // publicó la última vez para esta pista (window.__VENTANA_EFECTIVA_POR_PISTA): es la
      // que va a aplicar después, así que elegir octava con ella deja el tema intacto.
      const publicada = (window.__VENTANA_EFECTIVA_POR_PISTA || {})[String(meta.trackId || '').toLowerCase()];
      const candidataVentana = (Array.isArray(meta.registroVentana) && meta.registroVentana.length === 2) ? meta.registroVentana
        : (Array.isArray(publicada) && publicada.length === 2 ? publicada : null);
      const ventanaBanco = candidataVentana && Number.isFinite(Number(candidataVentana[0])) && Number.isFinite(Number(candidataVentana[1]))
        ? [Number(candidataVentana[0]), Number(candidataVentana[1])] : null;
      const sueloIdentidad = ventanaBanco ? ventanaBanco[0]
        : Math.max(36, (pitchesExistentes.length ? pitchesExistentes[0] : registroMediana - 12) - 2);
      // La base es la PRIMERA ALTURA CAPTURADA (misma nota de la escala), no la tónica: los
      // deltas del tema son diatónicos desde donde se cantó; colgados de otra nota de la
      // escala caen en cromáticas que el snap mueve (medido: 72,75,77 → 72,72,77). Solo se
      // cambia de octava para caber en la tesitura.
      let baseId = Number.isFinite(tema.primerPitch) ? tema.primerPitch + desplazamientoModulacion : tonica;
      const centroRef = ventanaBanco ? Math.round((ventanaBanco[0] + ventanaBanco[1]) / 2) : registroMediana;
      while (baseId < centroRef - 7) baseId += 12;
      while (baseId > centroRef + 7) baseId -= 12;
      const recorrido = [0]; let acc = 0; for (const d of tema.deltas) { acc += d; recorrido.push(acc); }
      const fueraDe = (b) => recorrido.filter((r) => b + r < sueloIdentidad || b + r > techoIdentidad).length;
      let mejor = baseId; let mejorFuera = fueraDe(baseId);
      for (const cand of [baseId - 12, baseId + 12, baseId - 24, baseId + 24]) {
        if (cand < 36 || cand > 90) continue;
        const f = fueraDe(cand);
        if (f < mejorFuera || (f === mejorFuera && Math.abs(cand - centroRef) < Math.abs(mejor - centroRef))) { mejor = cand; mejorFuera = f; }
      }
      tema.baseIdentidad = mejor;
      return mejor;
    }
    
  }

  // EL TEMA DE IDENTIDAD VUELVE A LA ESCALA DEL COMPÁS SI CABE (2026-10-26, el usuario en asiandub/templo con
  // quienSono: notas «desafinadas» en el dan tranh). Atribución por knobs: las 15 notas fuera del frigio eran TODAS
  // del tema (SONG_THEME_ENGINE=false → 0). La variante de identidad se emite sin cuantizar desde el 09-07 porque el
  // snap contra una escala TRANSITORIA aplastaba el tema en una nota; pero aquí es lo contrario: el tema se capturó
  // bajo una armonía pasajera (compases en Fa) y vuelve crudo —Do, Fa♯— sobre la tanpura clavada en la tónica, donde
  // todo lo que no está en el raga se oye como nota mal afinada. Regla: se pliega a la escala vigente SOLO si el
  // pliegue respeta el contorno (ninguna pareja de notas distintas seguidas cae en la misma altura); si lo aplastara,
  // queda como estaba (la razón del 09-07 sigue en pie).
  // EL TECHO BAJA LA FRASE ENTERA (2026-12-17, juez: solista de punk 4 SALTARINA en dos caras). El techo del tema que vuelve
  // es lo más agudo que ya toca la pista +2, y se aplicaba nota a nota: la cabeza que pasaba de él caía una octava y el
  // resto no. Espiado en post-punk: «Mi Sol La Mi La» un tono abajo con techo en Fa#4 salía «Re4 Fa#4 Sol3 Re4 Sol3», once
  // semitonos en una semicorchea, y el estribillo lo repetía en todas sus vueltas. Ahora la frase que pasa del techo por
  // poco (el techo ya es «lo probado + 2») se queda donde está, y el atril la coloca entera después; la que pasa de verdad
  // baja entera por octavas. Solo si así se hundiera bajo el suelo de siempre (30) se vuelve al pliegue nota a nota.
  const HOLGURA_SOBRE_EL_TECHO = 3;
  function plegarLaFraseBajoElTecho(notas) {
    if (!Array.isArray(notas) || !notas.length) return notas;
    const techo = Number(notas.__techo);
    const alturas = notas.map((nota) => Number(nota.pitch)).filter(Number.isFinite);
    if (Number.isFinite(techo) && alturas.length && Math.max(...alturas) > techo + HOLGURA_SOBRE_EL_TECHO) {
      const bajada = Math.ceil((Math.max(...alturas) - techo) / 12) * 12;
      const caben = Math.min(...alturas) - bajada >= 30;
      for (const nota of notas) {
        let altura = Number(nota.pitch);
        if (!Number.isFinite(altura)) continue;
        if (caben) altura -= bajada;
        else while (altura > techo) altura -= 12;
        nota.pitch = altura;
      }
    }
    for (const nota of notas) if (Number.isFinite(Number(nota.pitch))) nota.pitch = Math.max(28, Math.min(96, Number(nota.pitch)));
    return notas;
  }

  function renderizarTema(midiClip, meta, targetIdx, variante) {
    const notas = plegarLaFraseBajoElTecho(renderizarTemaCrudo(midiClip, meta, targetIdx, variante));
    if (!variante || !variante.identidad || !Array.isArray(notas) || notas.length < 2) return notas;
    if (typeof window.quantizeToGenreScale !== 'function' || typeof window.getAutoComposerScaleIntervals !== 'function') return notas;
    const intervalos = window.getAutoComposerScaleIntervals(null);
    if (!Array.isArray(intervalos) || !intervalos.length) return notas;
    const tonica = window.KeyModulation.tonicaViva();
    const plegadas = notas.map((nota) => window.quantizeToGenreScale(Math.round(Number(nota.pitch)), tonica, intervalos));
    const enOrden = notas.map((nota, i) => i).sort((a, b) => (Number(notas[a].startStep) || 0) - (Number(notas[b].startStep) || 0));
    for (let k = 1; k < enOrden.length; k += 1) {
      const previa = enOrden[k - 1], actual = enOrden[k];
      if (Number(notas[previa].pitch) !== Number(notas[actual].pitch) && plegadas[previa] === plegadas[actual]) return notas;
    }
    notas.forEach((nota, i) => { nota.pitch = Math.max(28, Math.min(96, plegadas[i])); });
    return notas;
  }

  // Las derivaciones que cambian UNA cosa del motivo (ver el comentario de dentro). Devuelve las notas, o null si el
  // motivo es demasiado corto para esa manera y el llamador cae a la compresión rítmica.
  function variacionDelMotivo(derivacion, alturas, desde, ancho, vel, emitir) {
    const n = alturas.length;
    const notas = [];
    // LAS OTRAS MANERAS DE VARIAR UN MOTIVO (2026-11-03, PLAN-DIEZ F3.2). Con tres derivaciones el desarrollo se oía
    // como tres moldes que rotan; el repertorio de un compositor tiene más, y cada una cambia UNA cosa del motivo para
    // que lo demás lo siga haciendo reconocible:
    //  - 'intervalo': el salto más característico se abre (o el paso se convierte en tercera): mismo ritmo, mismo dibujo.
    //  - 'invertido': el motivo boca abajo con su ritmo; el encaje a la escala lo deja diatónico.
    //  - 'desplazado': las mismas alturas una corchea más tarde, contra el tiempo — el oído reconoce la melodía y oye
    //    que ha cambiado de sitio.
    //  - 'secuencia': la cabeza dicha dos veces en medio compás cada una, la segunda un grado más abajo. La secuencia
    //    MODULANTE se descarta a propósito: la armonía no modula con el motivo, y una cabeza en otra tonalidad sobre los
    //    mismos acordes es el choque vertical que persiguen los detectores (la misma razón que el cambio de modo).
    //  - 'recorte': la cabeza sin la cola, y la última nota se queda sonando — la pregunta sin respuesta.
    //  - 'extension': el motivo entero y una nota más que sigue su último movimiento por grado, comprimiendo la cola.
    if (derivacion === 'intervalo' && n >= 2) {
      let elegido = 0;
      for (let i = 1; i < n - 1; i += 1) if (Math.abs(tema.deltas[i]) > Math.abs(tema.deltas[elegido])) elegido = i;
      const salto = tema.deltas[elegido];
      const abierto = Math.abs(salto) <= 2 ? salto + (salto < 0 ? -2 : 2) : salto - Math.sign(salto) * 2;
      const variadas = [alturas[0]];
      for (let i = 1; i < n; i += 1) variadas.push(variadas[i - 1] + (i - 1 === elegido ? abierto : tema.deltas[i - 1]));
      for (let i = 0; i < n; i += 1) {
        const start = desde + tema.startsRel[i];
        if (start >= desde + ancho) break;
        emitir(notas, variadas[i], start, Math.min(tema.dursSteps[i], desde + ancho - start), vel * 0.98);
      }
      return notas;
    }
    if (derivacion === 'invertido') {
      for (let i = 0; i < n; i += 1) {
        const start = desde + tema.startsRel[i];
        if (start >= desde + ancho) break;
        emitir(notas, 2 * alturas[0] - alturas[i], start, Math.min(tema.dursSteps[i], desde + ancho - start), vel * 0.97);
      }
      return notas;
    }
    if (derivacion === 'desplazado') {
      const corchea = Math.max(1, Math.round(ancho / 8));
      for (let i = 0; i < n; i += 1) {
        const start = desde + tema.startsRel[i] + corchea;
        if (start >= desde + ancho) break;
        emitir(notas, alturas[i], start, Math.min(tema.dursSteps[i], desde + ancho - start), vel * (i === 0 ? 1.02 : 0.95));
      }
      return notas;
    }
    if (derivacion === 'secuencia' && n >= 3) {
      const mitad = Math.floor(ancho / 2);
      const finDeLaCabeza = tema.startsRel[2] + tema.dursSteps[2] - tema.startsRel[0];
      const escala = Math.min(1, mitad / Math.max(1, finDeLaCabeza));
      for (let vez = 0; vez < 2; vez += 1) {
        for (let i = 0; i < 3; i += 1) {
          const start = desde + vez * mitad + Math.round((tema.startsRel[i] - tema.startsRel[0]) * escala);
          const siguiente = i < 2 ? desde + vez * mitad + Math.round((tema.startsRel[i + 1] - tema.startsRel[0]) * escala) : desde + (vez + 1) * mitad;
          emitir(notas, alturas[i] - 2 * vez, start, Math.max(1, siguiente - start), vel * (vez ? 0.92 : 1));
        }
      }
      return notas;
    }
    if (derivacion === 'recorte' && n >= 3) {
      const nCabeza = n - 1;
      for (let i = 0; i < nCabeza; i += 1) {
        const start = desde + tema.startsRel[i];
        if (start >= desde + ancho) break;
        const dur = i === nCabeza - 1 ? desde + ancho - start : Math.min(tema.dursSteps[i], desde + ancho - start);
        emitir(notas, alturas[i], start, dur, vel * (i === nCabeza - 1 ? 0.92 : 0.98));
      }
      return notas;
    }
    if (derivacion === 'extension' && n >= 2) {
      const ultimoInicio = desde + tema.startsRel[n - 1];
      const queda = desde + ancho - ultimoInicio;
      if (queda >= 2) {
        for (let i = 0; i < n - 1; i += 1) {
          const start = desde + tema.startsRel[i];
          emitir(notas, alturas[i], start, Math.min(tema.dursSteps[i], ultimoInicio - start), vel);
        }
        const mitadDeLaCola = Math.max(1, Math.floor(queda / 2));
        const sentido = Math.sign(tema.deltas[n - 2]) || -1;
        emitir(notas, alturas[n - 1], ultimoInicio, mitadDeLaCola, vel * 0.96);
        emitir(notas, alturas[n - 1] + sentido * 2, ultimoInicio + mitadDeLaCola, queda - mitadDeLaCola, vel * 0.92);
        return notas;
      }
    }
    return null;
  }

  function renderizarTemaCrudo(midiClip, meta, targetIdx, variante) {
    const factor = Math.max(1, Number(variante.factor) || 1);
    const intervalos = (typeof window.getAutoComposerScaleIntervals === 'function')
      ? window.getAutoComposerScaleIntervals(null) : null;
    const tonica = window.KeyModulation.tonicaViva();
    const snap = ((typeof window.quantizeToGenreScale === 'function')
      && Array.isArray(intervalos) && intervalos.length)
      ? (p) => window.quantizeToGenreScale(Math.round(p), tonica, intervalos)
      : (p) => Math.round(p);
    const pitchesExistentes = midiClip.notes.map((n) => Number(n.pitch)).filter(Number.isFinite).sort((a, b) => a - b);
    const registroMediana = pitchesExistentes.length
      ? pitchesExistentes[Math.floor(pitchesExistentes.length / 2)]
      : tonica + 12;
    const registroMax = pitchesExistentes.length ? pitchesExistentes[pitchesExistentes.length - 1] : registroMediana + 12;
    const raizCompas = (Array.isArray(meta.chordRootPerBar) && Number.isFinite(Number(meta.chordRootPerBar[targetIdx])))
      ? Number(meta.chordRootPerBar[targetIdx])
      : registroMediana;
    let base = raizCompas;
    while (base < registroMediana - 7) base += 12;
    while (base > registroMediana + 7) base -= 12;
    base += Number(variante.subida) || 0;
    let techoDeLaSubida = registroMax + 2;
    if (variante.identidad) {
      base = baseDeIdentidad(meta, registroMediana, registroMax, pitchesExistentes, tonica);
      if ((Number(variante.subida) || 0) > 0) {
        techoDeLaSubida = techoDeIdentidad(meta, registroMax);
        base += subidaQueCabe(base, Number(variante.subida), techoDeLaSubida);
      }
    }
    // Techo: lo más alto que el material REAL ya toca (+2) — la apoteosis sube
    // sin salirse de la tesitura probada del banco. techoAbsoluto = tope duro
    // extra (p.ej. la cita del bajo no debe salir del registro de bajo).
    const techo = Math.min(
      Number.isFinite(Number(variante.techoAbsoluto)) ? Number(variante.techoAbsoluto) : 96,
      (Number(variante.subida) || 0) > 0 ? techoDeLaSubida : 96,
    );
    const velocidades = midiClip.notes.map((n) => Number(n.velocity)).filter(Number.isFinite).sort((a, b) => a - b);
    const velBase = velocidades.length ? velocidades[Math.floor(velocidades.length / 2)] : 92;
    let velMul = Number(variante.velMul) || 1;
    // v2 (director emocional): la dinámica del tema respira con la TENSIÓN del
    // compás destino — la misma apoteosis empuja más en pleno clímax que en su
    // rampa de entrada, y el eco es aún más leve en el valle del break.
    // ±8% alrededor del centro (sutil a propósito).
    if (window.EmotionDirector?.atBar) {
      const barDestino = compasDeLaCancionQueToca(meta.startBar) + targetIdx;
      const tension = Number(window.EmotionDirector.atBar(barDestino)?.tension);
      if (Number.isFinite(tension)) velMul *= 0.92 + 0.16 * Math.min(1, Math.max(0, tension));
    }
    const desde = targetIdx * STEPS();
    // Las variantes de IDENTIDAD no se cuantizan (2026-09-07): sus alturas ya estaban en la
    // escala al capturarlas; el snap contra una escala transitoria distinta (modulación,
    // transgresión) aplastaba el tema en una sola nota (medido: 80,78,78,78,73 → 84 ×5).
    const snapEfectivo = (variante.identidad) ? ((p) => Math.round(p)) : snap;
    // El techo se aplica a la frase ya escrita (plegarLaFraseBajoElTecho), no aquí nota a nota.
    const emitir = (notas, pitchCrudo, start, dur, vel) => {
      let plegado = pitchCrudo;
      while (plegado < 30) plegado += 12;
      if (!Object.prototype.hasOwnProperty.call(notas, '__techo')) Object.defineProperty(notas, '__techo', { value: techo });
      notas.push({
        pitch: snapEfectivo(plegado),
        startStep: start,
        durationSteps: Math.max(1, dur),
        velocity: Math.max(1, Math.min(127, Math.round(vel))),
        selected: false,
      });
    };

    const notas = [];
    const signo = variante.invertir === true ? -1 : 1;   // inversión: el contorno al revés
    if (variante.secuenciaAsc) {
      // FRAGMENTACIÓN (build): célula = cabeza del tema (3 notas, siempre
      // reconocible — regla del diseño) repetida subiendo +2/+4, con la dinámica
      // creciendo hacia la última repetición (la "promesa" del build).
      const nCabeza = Math.min(3, tema.startsRel.length);
      const celulaFin = tema.startsRel[nCabeza - 1] + tema.dursSteps[nCabeza - 1] - tema.startsRel[0];
      const espacioRep = Math.max(4, Math.ceil(celulaFin / 4) * 4);
      const repes = Math.max(1, Math.min(3, Math.floor(STEPS() / espacioRep)));
      for (let r = 0; r < repes; r += 1) {
        let paseo = base + r * 2;
        for (let i = 0; i < nCabeza; i += 1) {
          if (i > 0) paseo += signo * tema.deltas[i - 1];
          const start = desde + r * espacioRep + (tema.startsRel[i] - tema.startsRel[0]);
          if (start >= desde + STEPS()) break;
          // Recorte al compás: la fragmentación solo vació ESTE compás — una nota
          // larga que sobresalga invadiría el siguiente (solape con material vivo).
          const durRecortada = Math.min(tema.dursSteps[i], desde + STEPS() - start);
          emitir(notas, paseo, start, durRecortada, velBase * (0.9 + 0.09 * r) * velMul);
        }
      }
      return notas;
    }
    // DESARROLLO MOTÍVICO (2026-08-23, "composición, belleza y arte": entre cita y cita
    // el lead generaba material NUEVO cada compás y nada volvía). Tres derivaciones que
    // conservan la identidad del motivo y cambian su sentido, como en una frase clásica
    // o en el desarrollo de un taqsim:
    //  - 'retrogrado': el contorno al revés (la cola se vuelve cabeza).
    //  - 'consecuente': la cabeza literal y luego la línea BAJA por grados hasta la raíz del
    //    acorde con una nota larga — la respuesta que cierra lo que la exposición abrió.
    //  - 'ritmo': las mismas alturas comprimidas a media ancho y el resto del compás en
    //    silencio — el motivo dicho deprisa y el aire que sigue.
    if (variante.desarrollo) {
      const n = tema.startsRel.length;
      const alturas = [base];
      for (let i = 1; i < n; i += 1) alturas.push(alturas[i - 1] + tema.deltas[i - 1]);
      const ancho = STEPS();
      if (variante.desarrollo === 'retrogrado') {
        const reves = alturas.slice().reverse();
        for (let i = 0; i < n; i += 1) {
          const start = desde + tema.startsRel[i];
          if (start >= desde + ancho) break;
          emitir(notas, reves[i], start, Math.min(tema.dursSteps[i], desde + ancho - start), velBase * velMul * 0.97);
        }
        return notas;
      }
      if (variante.desarrollo === 'consecuente') {
        const nCabeza = Math.max(2, Math.min(3, Math.ceil(n / 2)));
        let ultimoFin = desde;
        for (let i = 0; i < nCabeza; i += 1) {
          const start = desde + tema.startsRel[i];
          if (start >= desde + ancho) break;
          emitir(notas, alturas[i], start, tema.dursSteps[i], velBase * velMul);
          ultimoFin = start + tema.dursSteps[i];
        }
        // Bajada por grados (pasos de escala ≈ 2 st antes del snap) hasta la raíz, y cierre largo.
        let altura = alturas[nCabeza - 1];
        const paso = Math.max(2, Math.min(4, Math.round(ancho / 8)));
        let start = ultimoFin;
        while (altura - 2 > base && start + paso < desde + ancho - paso) {
          altura -= 2;
          emitir(notas, altura, start, paso, velBase * velMul * 0.9);
          start += paso;
        }
        if (start < desde + ancho) emitir(notas, base, start, desde + ancho - start, velBase * velMul * 0.95);
        return notas;
      }
      const variada = variacionDelMotivo(variante.desarrollo, alturas, desde, ancho, velBase * velMul, emitir);
      if (variada) return variada;
      // 'ritmo': compresión ×0,5 y silencio después.
      for (let i = 0; i < n; i += 1) {
        const start = desde + Math.round(tema.startsRel[i] * 0.5);
        if (start >= desde + ancho) break;
        emitir(notas, alturas[i], start, Math.max(1, Math.round(tema.dursSteps[i] * 0.5)), velBase * velMul * (i === 0 ? 1.04 : 0.94));
      }
      return notas;
    }
    // Tema completo (exposición / apoteosis / recuerdo / cita) o solo la CABEZA
    // (eco del break: 3 notas y silencio), factor 1 o ×2.
    const nNotas = variante.soloCabeza ? Math.min(3, tema.startsRel.length) : tema.startsRel.length;
    // La variante reserva anchoBars compases: un recuerdo de un compás de un tema de dos se salía de su hueco y pisaba lo
    // que hubiera detrás.
    const compasesDelHueco = Math.min(tema.anchoBars * factor, Number(variante.anchoBars) || Infinity);
    const topeStep = desde + compasesDelHueco * STEPS();
    let paseo = base;
    for (let i = 0; i < nNotas; i += 1) {
      if (i > 0) paseo += signo * tema.deltas[i - 1];
      const start = desde + Math.round(tema.startsRel[i] * factor);
      if (start >= topeStep) break;
      const dur = Math.min(topeStep - start, Math.round(tema.dursSteps[i] * factor));
      emitir(notas, paseo, start, dur, velBase * velMul * (i === 0 ? 1.05 : 0.97));
    }
    return notas;
  }

  // Variantes audibles por fase (F2: groove/outro · F3: build/peak). Cada fase
  // prueba sus variantes en orden (la aumentada cae a literal si no hay sitio).
  const VARIANTES_AUDIBLES = {
    // EXPOSICIÓN DOBLE (2026-09-07, "la historia no tiene protagonista": motivos que vuelven con
    // mediana 0,12 y 29/108 canciones a cero). El oyente no reconoce lo que vuelve si no lo oyó
    // claro DOS veces seguidas: la exposición se permite dos veces en groove y consecutivas —
    // la única excepción a la regla "nunca consecutivos", porque repetir ES la exposición.
    groove: { porSeccion: 2, variantes: [{ nombre: 'exposicion', factor: 1, permiteConsecutivo: true, identidad: true }] },
    // INVERSIÓN (2026-08-22, mirada de compositor): de las transformaciones clásicas faltaba
    // la que cambia el carácter sin cambiar la identidad — el motivo BOCA ABAJO (lo que subía
    // baja). El tema vive como deltas, así que invertir es negar los deltas y dejar que el
    // snap a escala la haga diatónica. En el build, la 2ª de las 3 apariciones va invertida
    // ('alterna'): la cabeza sube por secuencia pero dibuja el contorno contrario; el
    // oyente la reconoce y a la vez oye que es otra cosa. En el break, el eco va invertido
    // en canciones impares. La apoteosis y la exposición siguen literales: son la identidad.
    // Cambio de MODO descartado a propósito: la armonía no cambia de modo con el motivo y un
    // tema en menor sobre acordes mayores es el choque vertical que los detectores persiguen.
    build: { porSeccion: 3, variantes: [{ nombre: 'fragmentacion-ascendente', secuenciaAsc: true, factor: 1, anchoBars: 1, invertir: 'alterna' }] },
    peak: {
      porSeccion: 2,
      // MENÚ DE CLÍMAX (2026-10-16, PLAN-DIEZ F4.5): la aumentación +12 en TODAS las canciones era cliché de
      // tráiler (auditoría: CLIMAX-CUADRADO 12/12). Tres maneras de llegar y la canción elige la suya (rotación
      // por canción en el bucle de abajo, knob CLIMAX_VARIADO): aumentada arriba, literal arriba, literal y
      // más fuerte en su registro (la reexposición «en grande», lo que hace una banda).
      variantes: [
        { nombre: 'apoteosis-aumentada', factor: 2, subida: 12, velMul: 1.08 },
        { nombre: 'apoteosis', factor: 1, subida: 12, velMul: 1.08 },
        { nombre: 'apoteosis-en-grande', factor: 1, subida: 0, velMul: 1.14 },
      ],
    },
    // ECO (F4): solo la cabeza del tema, floja, y el RESTO del compás vacío —
    // el silencio alrededor lo pone la propia sustitución del compás completo,
    // y cae dentro del hueco que INTENTIONAL_REST ya abre en el break (ambos
    // se disparan por la misma fase macro, sin acoplarse).
    break: { porSeccion: 1, variantes: [{ nombre: 'eco-aislado', factor: 1, velMul: 0.7, soloCabeza: true, anchoBars: 1, invertir: 'cancion-impar' }] },
    // RETORNO LITERAL (2026-09-07): TRATAMIENTOS declaraba apoteosis en 'final' pero esta tabla
    // no tenía entrada para esa fase → en el final no se inyectaba NADA (medido: 0 eventos de
    // tema en 'final' en 144 canciones). El desenlace de una canción es oír el tema entero tal
    // cual se expuso — sin subida ni aumentación, que son las del clímax — dos veces si cabe.
    final: { porSeccion: 2, variantes: [{ nombre: 'retorno-literal', factor: 1, velMul: 1.04, permiteConsecutivo: true, identidad: true }] },
    outro: {
      porSeccion: 1,
      variantes: [
        { nombre: 'recuerdo-aumentado', factor: 2, velMul: 0.8, identidad: true },
        { nombre: 'recuerdo', factor: 1, velMul: 0.8, identidad: true },
      ],
    },
  };

  // INYECCIÓN AUDIBLE — llamada desde el MISMO punto de escritura que la
  // observación (D5: una sola superficie). Groove/outro (F2) + build/peak (F3)
  // + break-eco (F4). Devuelve true si sustituyó notas (el llamador re-normaliza).

  // FOCO DE REPRISE (2026-08-26, Salto 3: "que el oyente RECONOZCA el tema"). Las citas
  // audibles se escriben en el clip… y el gobernador de densidad podía vetar la voz
  // portadora justo en esos compases (cupo gastado en lo que no suena — la razón de que
  // de 14-20 inyecciones solo 3-4 fueran audibles). Aquí se publican las ventanas de
  // reprise; el gobernador les da trato de protagonista. Se conservan las últimas 12.
  // La ventana se publica en el compás del ARREGLO: es el que comparan el gobernador, run-bar y el gesto de final.
  function marcarRepriseParaElGobernador(trackId, compasMusical, anchoBars, fase) {
    if (!trackId) return;
    const desdeBar = compasMusical - compasDeLaCancionQueToca(0);
    const lista = window.__songThemeRepriseBars || (window.__songThemeRepriseBars = []);
    const pistaVentana = String(trackId).toLowerCase();
    const hastaVentana = desdeBar + Math.max(1, anchoBars || 1);
    // Un clip regenerado vuelve a marcar la misma ventana: repetida gastaría el tope de 12 y
    // expulsaría ventanas de otras secciones que el gobernador todavía necesita.
    if (lista.some((ventana) => ventana.track === pistaVentana && ventana.desde === desdeBar && ventana.hasta === hastaVentana)) return;
    // `fase` la lee la respiración de run-bar: solo la cita de la intro abre el fader de una voz
    // que el director tiene callada en esa sección.
    lista.push({ track: String(trackId).toLowerCase(), desde: desdeBar, hasta: desdeBar + Math.max(1, anchoBars || 1), fase: fase || '' });
    if (lista.length > 12) lista.splice(0, lista.length - 12);
  }

  // Extraída de aplicarSongThemeAudible (guardián de tamaño de función). Devuelve true si inyectó.
  function reexponerTrasCaptura(midiClip, meta, startBar, durationBars, totalMacro, stats) {
    // RE-EXPOSICIÓN INMEDIATA (2026-09-07): la frase capturada ES la primera exposición; para
    // que el oyente la registre tiene que volver a oírla ENSEGUIDA, tal cual, antes de que el
    // build la fragmente. La regla "no machacar la captura ±4" y el cupo por fase la hacían
    // imposible cuando la captura caía al final del groove (lo normal: se captura en el
    // compás 20 de un groove que acaba en el 24). Va en la primera ventana que quepa entre
    // 2 y 10 compases tras la captura, sea la fase que sea, y no gasta cupo de fase.
    if (reexposicionViva()) return false;
    for (let idx = 0; idx < durationBars; idx += 1) {
        const barAbs = startBar + idx;
        const distancia = barAbs - tema.capturadoEnBar;
        if (distancia < Math.max(2, tema.anchoBars) || distancia > 10) continue;
        if (idx + tema.anchoBars > durationBars) continue;
        if (pistaVetadaEn(barAbs, meta.trackId)) continue;
        const notasRe = renderizarTema(midiClip, meta, idx, { nombre: 'reexposicion', factor: 1, identidad: true, velMul: 1.02 });
        if (!notasRe.length) continue;
        const desdeRe = idx * STEPS();
        const hastaRe = desdeRe + tema.anchoBars * STEPS();
        midiClip.notes = midiClip.notes
          .filter((n) => !(Number(n.startStep) >= desdeRe && Number(n.startStep) < hastaRe))
          .concat(notasRe);
        sellarClipConTema(midiClip, desdeRe, hastaRe, 'reexposicion');
        registrarInyeccion(claveDeLaSeccion('reexposicion', barAbs, totalMacro), barAbs, midiClip, 'reexposicion', notasRe);
        ultimoBarAudible = barAbs;
        apariciones.push({ bar: barAbs, fase: faseDeCompas(barAbs), transformacion: 'reexposicion', modo: 'audible' });
        marcarRepriseParaElGobernador(meta.trackId, barAbs, tema.anchoBars);
        if (window.AutoDJCompositionTrace?.recordLayerEvents) {
          window.AutoDJCompositionTrace.recordLayerEvents('SongTheme', 1, { section: faseDeCompas(barAbs) + ':reexposicion:audible' });
        }
        stats.inyectadas += 1;
        return true;
    }
    return false;
  }

  // EL TEMA VUELVE GRANDE EN EL COMPÁS DEL CLÍMAX (2026-09-08, segundo consumidor del director,
  // ver plan-de-cancion.js). Hasta hoy la apoteosis del pico caía donde el bucle encontrara
  // hueco, sujeta al "nunca consecutivos" y al cupo: podía llegar a mitad del drop o no llegar.
  // Ahora, si el plan conoce el compás del clímax y ese compás cae dentro de este clip, la
  // apoteosis se escribe AHÍ, con identidad (desde la altura de la captura, sin snap), una
  // octava arriba y más fuerte, y salta las dos reglas de espaciado: el evento es el drop, no
  // una aparición más. Una sola vez por canción; el cupo del pico la cuenta como propia.
  let climaxHecho = null;   // 'cancion:bar' de la última apoteosis planificada
  let pedidoHecho = null;   // 'cancion:bar' del último tema pedido en vivo (mando)
  function apoteosisPlanificada(midiClip, meta, startBar, durationBars, totalMacro, stats) {
    if (!window.PlanDeCancion) return false;
    const plan = window.PlanDeCancion.actual();
    if (!plan) return false;
    // MANDO EN VIVO: 'cambia el tema' pide el tema entero en la frontera de frase siguiente.
    const pedido = Number.isFinite(plan.temaPedidoEnBar) && plan.temaPedidoEnBar >= startBar && plan.temaPedidoEnBar < startBar + durationBars
      && pedidoHecho !== plan.cancion + ':' + plan.temaPedidoEnBar;
    if (!pedido && !Number.isFinite(plan.climaxEnBar)) return false;
    const barAbs = pedido ? plan.temaPedidoEnBar : plan.climaxEnBar;
    if (barAbs < startBar || barAbs >= startBar + durationBars) return false;
    const clave = plan.cancion + ':' + barAbs;
    if (!pedido && climaxHecho === clave) return false;
    if (pistaVetadaEn(barAbs, meta.trackId)) return false;
    if (laVozCantaAqui(barAbs, meta.trackId)) return false;
    if (Math.abs(barAbs - tema.capturadoEnBar) < 4) return false;
    const idx = barAbs - startBar;
    const fase = faseDeCompas(barAbs);
    const variante = pedido
      ? { nombre: 'tema-pedido', factor: 1, velMul: 1.06, identidad: true, permiteConsecutivo: true }
      : { nombre: 'apoteosis-planificada', factor: 1, subida: 12, velMul: 1.12, identidad: true, permiteConsecutivo: true };
    let anchoRender = tema.anchoBars;
    if (idx + anchoRender > durationBars) anchoRender = Math.max(1, durationBars - idx);
    const notasTema = renderizarTema(midiClip, meta, idx, anchoRender < tema.anchoBars
      ? Object.assign({}, variante, { soloCabeza: true, anchoBars: anchoRender }) : variante);
    if (!notasTema.length) return false;
    const desde = idx * STEPS();
    const hasta = desde + anchoRender * STEPS();
    midiClip.notes = midiClip.notes
      .filter((n) => !(Number(n.startStep) >= desde && Number(n.startStep) < hasta))
      .concat(notasTema);
    sellarClipConTema(midiClip, desde, hasta, variante.nombre);
    const claveSeccion = claveDeLaSeccion(fase, barAbs, totalMacro);
    contadorAudible[claveSeccion] = (contadorAudible[claveSeccion] || 0) + 1;
    registrarInyeccion(claveSeccion, barAbs, midiClip, variante.nombre, notasTema);
    ultimoBarAudible = barAbs;
    if (pedido) pedidoHecho = clave; else climaxHecho = clave;
    apariciones.push({ bar: barAbs, fase, transformacion: variante.nombre, modo: 'audible', planificado: true });
    marcarRepriseParaElGobernador(meta.trackId, barAbs, anchoRender);
    if (window.AutoDJCompositionTrace?.recordLayerEvents) {
      window.AutoDJCompositionTrace.recordLayerEvents('SongTheme', 1, { section: fase + ':apoteosis-planificada:audible' });
    }
    stats.inyectadas += 1;
    stats.planificadas = (stats.planificadas || 0) + 1;
    if (pedido) stats.pedidos = (stats.pedidos || 0) + 1;
    return true;
  }

  // Extraída de aplicarSongThemeAudible (guardián de tamaño de función). Devuelve true si citó.
  function citarTemaEnLaIntro(midiClip, meta, startBar, durationBars, stats) {
    // ── INTRO TEMÁTICA (Fase 3, auditoría 07-23): la intro PRESENTA material, no solo apila
    // capas. Como el tema de ESTA canción aún no existe (se captura en groove/build), la intro
    // enuncia la CABEZA del tema de la canción ANTERIOR (el hilo del setlist), suave y a solo,
    // cuantizada a la escala VIVA (canción nueva = tonalidad nueva). 1× por canción.
    // LA CITA SE ESCRIBÍA Y NO SE OÍA (2026-09-10, 144 snapshots): 3 notas a velocidad 58, una
    // vez, en el lead — que el director tiene en 'descansa' en la intro de 26 de sus 28
    // partituras. En el 42 % de las citas el fader de esa voz estaba por debajo de 0,3, y en
    // house/dark/clásica/cinematic por debajo de 0,1. Ahora es una frase (hasta 5 notas, vel 72)
    // que vuelve una segunda vez, y run-bar abre el fader de su voz solo en esos compases.
    const citaIntroAudible = true;
    // NO TODAS LAS INTROS EMPIEZAN CITANDO (2026-11-17): la cabeza del tema anterior sonaba dos veces, en el primer compás
    // y cuatro después, en la intro de todas las canciones. Ahora la canción saca dos citas, una o ninguna (dos de cada
    // cuatro canciones llevan una; una, dos; y una empieza limpia).
    const CITAS_POR_CANCION = [2, 1, 0, 1];
    const cancionDeLaCita = Math.abs(Math.round(Number(window.state?.autoComposerSongCounter) || 0));
    const tandaDeLaCita = Math.floor(cancionDeLaCita / CITAS_POR_CANCION.length);
    const citasIntroMaximas = CITAS_POR_CANCION[(cancionDeLaCita + ((Math.imul(tandaDeLaCita + 5, 2654435761) >>> 0) >>> 13)) % CITAS_POR_CANCION.length];
    if (citasIntroMaximas === 0) return false;
    // Con las citas ya gastadas se sigue entrando si el clip contiene un compás citado: el
    // refresco reescribe clips enteros y, sin esto, la cita desaparecía al regenerarse.
    const clipTieneCompasCitado = citaIntroAudible
      && Array.from({ length: durationBars }, (_, idx) => startBar + idx).some((bar) => compasesCitadosEnIntro.has(bar));
    if (!tema && (!introAnticipoHecho || clipTieneCompasCitado) && audibleActivo()) {
      const hist = window.__songThemeHistory;
      // EL MOTIVO DE LA SESIÓN (2026-09-09) tiene preferencia sobre la cadena: cada pocas
      // canciones vuelve el motivo de la noche transformado (aumentado, invertido, retrógrado)
      // en vez de la cita a la canción anterior. Si no toca retorno devuelve null y esto sigue
      // funcionando exactamente como siempre. Ver src/autodj/motivo-de-la-sesion.js.
      const retornoDeSesion = (window.MotivoDeLaSesion && typeof window.MotivoDeLaSesion.temaACitar === 'function')
        ? window.MotivoDeLaSesion.temaACitar(hist) : null;
      const temaPrevio = retornoDeSesion ? retornoDeSesion.tema
        : ((Array.isArray(hist) && hist.length) ? hist[hist.length - 1].tema : null);
      const notasDeLaCita = retornoDeSesion ? (Number(retornoDeSesion.notas) || 3) : (citaIntroAudible ? 5 : 3);
      if (temaPrevio && Array.isArray(temaPrevio.deltas) && Array.isArray(temaPrevio.startsRel)) {
        let inyectoCitaDeIntro = false;
        for (let idx = 0; idx < durationBars; idx += 1) {
          const barAbs = startBar + idx;
          if (faseDeCompas(barAbs) !== 'intro') continue;
          // Compás ya citado = el clip se ha regenerado: se reescribe sin contarla. Uno nuevo solo
          // si quedan citas y han pasado 4 compases, que la frase respire antes de volver.
          const reescribeLaMisma = citaIntroAudible && compasesCitadosEnIntro.has(barAbs);
          if (!reescribeLaMisma && (introAnticipoHecho || barAbs - ultimoBarCitaIntro < 4)) continue;
          const intervalosIntro = (typeof window.getAutoComposerScaleIntervals === 'function')
            ? window.getAutoComposerScaleIntervals(null) : null;
          const tonicaIntro = window.KeyModulation.tonicaViva() + 12;
          const snapIntro = (typeof window.quantizeToGenreScale === 'function'
            && Array.isArray(intervalosIntro) && intervalosIntro.length)
            ? (p) => window.quantizeToGenreScale(Math.round(p), tonicaIntro, intervalosIntro)
            : (p) => Math.round(p);
          const desdeIntro = idx * STEPS();
          const nCabezaIntro = Math.min(notasDeLaCita, temaPrevio.startsRel.length);
          const notasIntro = [];
          let paseoIntro = tonicaIntro;
          for (let i = 0; i < nCabezaIntro; i += 1) {
            if (i > 0) paseoIntro += temaPrevio.deltas[i - 1] || 0;
            const pitchIntro = Math.max(45, Math.min(84, snapIntro(paseoIntro)));
            const startIntro = desdeIntro + (temaPrevio.startsRel[i] - temaPrevio.startsRel[0]);
            const durIntro = Math.max(2, Number(temaPrevio.dursSteps?.[i]) || 2);
            notasIntro.push(typeof window.createMidiNote === 'function'
              ? window.createMidiNote(pitchIntro, startIntro, durIntro, citaIntroAudible ? 72 : 58)
              : { pitch: pitchIntro, startStep: startIntro, durationSteps: durIntro, velocity: citaIntroAudible ? 72 : 58, selected: false });
          }
          if (notasIntro.length) {
            const hastaIntro = desdeIntro + STEPS();
            midiClip.notes = midiClip.notes
              .filter((n) => !(Number(n.startStep) >= desdeIntro && Number(n.startStep) < hastaIntro))
              .concat(notasIntro);
            if (!reescribeLaMisma) { citasDeIntro += 1; ultimoBarCitaIntro = barAbs; }
            compasesCitadosEnIntro.add(barAbs);
            introAnticipoHecho = citasDeIntro >= citasIntroMaximas;
            apariciones.push({ bar: barAbs, fase: 'intro', transformacion: 'anticipo-cabeza', modo: 'audible' });
            marcarRepriseParaElGobernador(meta.trackId, barAbs, 1, 'intro');
            if (window.AutoDJCompositionTrace?.recordLayerEvents) {
              window.AutoDJCompositionTrace.recordLayerEvents('SongTheme', 1, { section: 'intro:anticipo:audible' });
            }
            stats.inyectadas += 1;
            // Un clip largo puede contener las dos citas: se sigue recorriendo en vez de salir en
            // la primera (salir aquí perdía la segunda cada vez que se regeneraba el clip).
            inyectoCitaDeIntro = true;
            if (!citaIntroAudible) return true;
          }
        }
        if (inyectoCitaDeIntro) return true;
      }
    }
    return false;
  }

  function aplicarSongThemeAudible(midiClip, meta = {}) {
    // Estadísticas de rechazo (diagnóstico/calibración): window.__songThemeStats.
    const stats = window.__songThemeStats || (window.__songThemeStats = {
      llamadas: 0, sinTema: 0, faseFuera: 0, presupuesto: 0, sinHueco: 0, inyectadas: 0,
    });
    stats.llamadas += 1;
    if (!midiClip || !Array.isArray(midiClip.notes)) return false;
    // LA TONADA REAL ES EL TEMA (2026-11-10, el usuario en celta pipe-march: «las melodías son súper pobres»). Medido:
    // al abrir cada sección la cita del tema sustituía cuatro compases del reel transcrito (10-12 notas por compás)
    // por un motivo de dos compases con 5 y 3 notas, repetido dos veces. Una tonada de sesión ya trae su identidad:
    // no se cita encima (la misma exención que el período del solista, 09-11).
    // Igual la melodía escrita sobre los acordes de su cara (cinematic batalla y asombro, 12-25): la cita del pico le quitaba
    // los dos primeros compases a la fanfarria, justo donde vuelve.
    if (midiClip.__tuneReal === true || midiClip.__melodiaConSuForma === true) return false;
    const startBar = compasDeLaCancionQueToca(meta.startBar);
    const durationBars = Math.max(1, Math.round(Number(meta.durationBars) || 1));
    // Frase de banco: solo la apoteosis del clímax planificado (ver refresh, puerta del lead).
    if (meta.soloClimax === true) {
      if (!tema || !audibleActivo()) { stats.sinTema += 1; return false; }
      return apoteosisPlanificada(midiClip, meta, startBar, durationBars, totalBarsMacro(), stats);
    }
    if (citarTemaEnLaIntro(midiClip, meta, startBar, durationBars, stats)) return true;
    if (!tema || !audibleActivo()) { stats.sinTema += 1; return false; }
    const totalMacro = totalBarsMacro();
    if (reexponerTrasCaptura(midiClip, meta, startBar, durationBars, totalMacro, stats)) return true;
    if (apoteosisPlanificada(midiClip, meta, startBar, durationBars, totalMacro, stats)) return true;
    let algunaFaseElegible = false;
    for (let idx = 0; idx < durationBars; idx += 1) {
      const barAbs = startBar + idx;
      const fase = faseDeCompas(barAbs); // fase donde SONARÁ, no donde se escribe
      const trat = VARIANTES_AUDIBLES[fase];
      if (!trat) continue;
      if (pistaVetadaEn(barAbs, meta.trackId)) { stats.pistaVetada = (stats.pistaVetada || 0) + 1; continue; }
      if (laVozCantaAqui(barAbs, meta.trackId)) { stats.vozCanta = (stats.vozCanta || 0) + 1; continue; }
      algunaFaseElegible = true;
      // F4.5: en el clímax, cada canción empieza el menú por una variante distinta (las demás siguen de reserva).
      const variantesDeLaFase = (fase === 'peak' && window.CLIMAX_VARIADO !== false && trat.variantes.length > 1)
        ? (() => { const giro = (Number(window.state?.autoComposerSongCounter) || 0) % trat.variantes.length; return trat.variantes.slice(giro).concat(trat.variantes.slice(0, giro)); })()
        : trat.variantes;
      for (const variante of variantesDeLaFase) {
        let varianteEfectiva = variante;
        let anchoRender = Number(variante.anchoBars) || (tema.anchoBars * (Number(variante.factor) || 1));
        // EL TEMA QUE NO CABE VOLVÍA A NO SONAR NUNCA (2026-08-14, oído: "drum&bass sin
        // narrativa"). Medido en el corpus: dnb y trance CAPTURAN su tema y lo inyectan
        // CERO veces, mientras techno lo reexpone 5. La causa es este `continue`: con el
        // lead escaso, la captura cae a la ventana de 2 compases (la de 1 no es "digna"),
        // y en clips de 2 compases un tema de ancho 2 solo cabría en idx 0 — y la
        // apoteosis aumentada (factor 2 = 4 compases) no cabe JAMÁS. El tema quedaba
        // guardado en memoria sin volver: justo lo que se oye como falta de narrativa.
        // Un motivo que no cabe entero se cita por su CABEZA — es el recurso clásico, y
        // el render ya lo sabe hacer (soloCabeza).
        if (idx + anchoRender > durationBars) {
          if (idx + 1 > durationBars) continue;
          varianteEfectiva = Object.assign({}, variante, {
            nombre: variante.nombre + '-recuerdo', soloCabeza: true, factor: 1, anchoBars: 1,
            secuenciaAsc: false,
          });
          anchoRender = 1;
        }
        if (Math.abs(barAbs - tema.capturadoEnBar) < 4) continue; // no machacar la captura
        if (barAbs - ultimoBarAudible < 2 && !variante.permiteConsecutivo) continue;   // nunca consecutivos (D4), salvo exposición/retorno
        const claveSeccion = claveDeLaSeccion(fase, barAbs, totalMacro);
        if (cupoGastado(claveSeccion, trat.porSeccion) >= trat.porSeccion) continue; // presupuesto (D4): vivas o sonadas, con tope de reintentos
        // Inversión: 'alterna' = la 2ª aparición de la sección; 'cancion-impar' = por canción.
        if (variante.invertir) {
          const aparicion = cupoGastado(claveSeccion);
          const contadorCancion = Number(window.state?.autoComposerSongCounter) || 0;
          const invertir = variante.invertir === 'alterna' ? (aparicion % 2 === 1)
            : (variante.invertir === 'cancion-impar' ? (contadorCancion % 2 === 1) : variante.invertir === true);
          if (invertir) varianteEfectiva = Object.assign({}, varianteEfectiva, { invertir: true, nombre: varianteEfectiva.nombre + '-invertida' });
          else varianteEfectiva = Object.assign({}, varianteEfectiva, { invertir: false });
        }
        const notasTema = renderizarTema(midiClip, meta, idx, varianteEfectiva);
        if (!notasTema.length) continue;
        const desde = idx * STEPS();
        const hasta = desde + anchoRender * STEPS();
        midiClip.notes = midiClip.notes
          .filter((n) => !(Number(n.startStep) >= desde && Number(n.startStep) < hasta))
          .concat(notasTema);
        sellarClipConTema(midiClip, desde, hasta, varianteEfectiva.nombre);
        contadorAudible[claveSeccion] = (contadorAudible[claveSeccion] || 0) + 1;
        registrarInyeccion(claveSeccion, barAbs, midiClip, varianteEfectiva.nombre, notasTema);
        ultimoBarAudible = barAbs;
        apariciones.push({ bar: barAbs, fase, transformacion: varianteEfectiva.nombre, modo: 'audible' });
        marcarRepriseParaElGobernador(meta.trackId, barAbs, anchoRender);
        if (window.AutoDJCompositionTrace?.recordLayerEvents) {
          window.AutoDJCompositionTrace.recordLayerEvents('SongTheme', 1, { section: fase + ':' + varianteEfectiva.nombre + ':audible' });
        }
        stats.inyectadas += 1;
        return true;
      }
    }
    // SEGUNDA PASADA: DESARROLLO (2026-08-23). Presupuesto de citas gastado → en los
    // géneros de desarrollo el lead sigue hablando del tema: un compás de cada dos
    // (nunca consecutivos) se sustituye por una derivación elegida por el compás
    // (retrógrado / consecuente / ritmo, rotando). El resto queda como material libre:
    // la proporción tema/libre es la de una frase, no la de un loop.
    // Knobs: SONG_THEME_DESARROLLO_GENRES=[...] sustituye la lista ([] apaga: `SONG_THEME_DESARROLLO=false` ya no lo
    // lee nadie, medido el 2026-11-03 — daba lo mismo con él que sin él); SONG_THEME_DESARROLLO_POR_SECCION (def 6).
    if (algunaFaseElegible && generoConDesarrollo()) {
      // NUEVE DERIVACIONES Y LA CUENTA ES DE LA CANCIÓN (2026-11-03, PLAN-DIEZ F3.2). La rotación contaba por sección y
      // el tope es de seis: con nueve maneras, las últimas no sonarían nunca. Se cuenta lo desarrollado en toda la
      // canción, y el orden alterna lo que se reconoce enseguida (consecuente, desplazado, recorte) con lo que más
      // transforma (inversión, retrógrado), para que dos compases seguidos de desarrollo no se alejen a la vez.
      const DERIVACIONES = ['consecuente', 'intervalo', 'retrogrado', 'desplazado', 'secuencia', 'invertido', 'recorte', 'ritmo', 'extension'];
      const desarrolladosEnLaCancion = Object.entries(contadorAudible).filter(([clave]) => clave.startsWith('desarrollo:')).reduce((suma, [, veces]) => suma + veces, 0);
      const topeSeccion = Number.isFinite(Number(window.SONG_THEME_DESARROLLO_POR_SECCION))
        ? Number(window.SONG_THEME_DESARROLLO_POR_SECCION) : 6;
      for (let idx = 0; idx < durationBars; idx += 1) {
        const barAbs = startBar + idx;
        const fase = faseDeCompas(barAbs);
        if (!/^(groove|build|peak)$/.test(fase)) continue;
        if (Math.abs(barAbs - tema.capturadoEnBar) < 4) continue;
        if (barAbs - ultimoBarAudible < 2) continue;
        if (laVozCantaAqui(barAbs, meta.trackId)) continue;
        const claveSeccion = claveDeLaSeccion('desarrollo:' + fase, barAbs, totalMacro);
        if ((contadorAudible[claveSeccion] || 0) >= topeSeccion) continue;
        const derivacion = DERIVACIONES[desarrolladosEnLaCancion % DERIVACIONES.length];
        const variante = { nombre: 'desarrollo-' + derivacion, desarrollo: derivacion, factor: 1, anchoBars: 1 };
        const notasTema = renderizarTema(midiClip, meta, idx, variante);
        if (!notasTema.length) continue;
        const desde = idx * STEPS();
        const hasta = desde + STEPS();
        midiClip.notes = midiClip.notes
          .filter((n) => !(Number(n.startStep) >= desde && Number(n.startStep) < hasta))
          .concat(notasTema);
        contadorAudible[claveSeccion] = (contadorAudible[claveSeccion] || 0) + 1;
        ultimoBarAudible = barAbs;
        apariciones.push({ bar: barAbs, fase, transformacion: variante.nombre, modo: 'audible' });
        if (window.AutoDJCompositionTrace?.recordLayerEvents) {
          window.AutoDJCompositionTrace.recordLayerEvents('SongTheme', 1, { section: fase + ':' + variante.nombre + ':audible' });
        }
        stats.inyectadas += 1;
        stats.desarrollos = (stats.desarrollos || 0) + 1;
        return true;
      }
    }
    if (algunaFaseElegible) { stats.sinHueco += 1; } else { stats.faseFuera += 1; }
    return false;
  }
  // Géneros donde el lead DESARROLLA el tema entre citas (empezando por los que más lo
  // agradecen: la clásica vive de la frase periódica y el maqam/raga del desarrollo de
  // una célula). Lista viva; las bandas entran cuando se haya oído en estos.
  // FUSIÓN (2026-08-28, el usuario: "le falta agresividad e INTENCIÓN… canciones que
  // transmitan"). Medido con SessionLedger.comoCanta: 10-13 contornos distintos en 16
  // compases y una recurrencia máxima de 2 — o sea, cada compás material nuevo y nada que
  // volviera. Fusión SÍ capturaba tema (no está en GENEROS_SIN_TEMA) pero se quedaba en la
  // primera pasada: una exposición en groove, tres citas en build y para de contar. Sin la
  // segunda pasada, el motivo no vuelve lo bastante como para reconocerse, y una canción
  // cuyo lead no repite nada no se recuerda.
  // Encaja con el género además de arreglarlo: sus referencias (rave melódico, big beat,
  // techno de festival) construyen sobre un ostinato que se desarrolla, no sobre frases sueltas.
  // RAGGAMUFFIN (2026-09-01, "arcaico/simple"): reggae y ska entran al desarrollo por la
  // vía de banda (isBandGenre), pero raggamuffin no es banda → su tema se quedaba en la
  // primera pasada y nada volvía. El ragga es EXACTAMENTE música de motivo que vuelve:
  // el riddim se versiona, el hook se martillea (el riddim digital de 1985 son dos frases repetidas).
  // EDM y TRANCE (2026-09-02, dictamen: "el himno no es un himno"): son los dos géneros
  // de HIMNO del catálogo —un hook de dos compases repetido hasta que se recuerda— y
  // estaban fuera del desarrollo: cada frase del lead era nueva. Big room y trance
  // épico viven de la repetición con variación mínima, no de la invención.
  const GENEROS_CON_DESARROLLO = new Set(['classical', 'orchestral', 'cinematic', 'arabic', 'indian', 'asiandub', 'fusion', 'synthwave', 'raggamuffin', 'edm', 'trance']);
  // SYNTHWAVE (2026-08-28, el usuario: "los instrumentos van a distinto rollo, no dicen
  // lo mismo"). Mismo cuadro que fusión y misma causa: el género capturaba tema pero se
  // quedaba en la primera pasada —una exposición y unas pocas citas—, así que cada voz
  // seguía generando su material sin que ninguna repitiera lo que había dicho otra. Con
  // la segunda pasada el lead vuelve sobre el motivo un compás de cada dos, y el motivo
  // es lo único que puede hacer que dos instrumentos "digan lo mismo": sin material
  // común no hay conjunto, hay coincidencia.
  // Y le pega al género: el synthwave se construye sobre un tema que vuelve —el terror ochentero,
  // el cine de sintetizador, el outrun son melodías reconocibles repitiéndose sobre un arpegio, no
  // improvisación sobre un colchón.
  function generoConDesarrollo() {
    const genero = String(window.state?.autoComposerGenre || '').toLowerCase();
    if (Array.isArray(window.SONG_THEME_DESARROLLO_GENRES)) return window.SONG_THEME_DESARROLLO_GENRES.includes(genero);
    if (GENEROS_CON_DESARROLLO.has(genero)) return true;
    // Bandas (rock/pop/jazz/blues/ska…): el solista de una banda también habla de la canción.
    return typeof window.isBandGenre === 'function' && window.isBandGenre(genero);
  }

  // CITA CRUZADA DEL BAJO (F3, peak): el BAJO enuncia el tema una vez por peak
  // — el momento de apoteosis en el que toda la banda "sabe la canción". Misma
  // capa, otro clip: se llama desde las rutas de escritura del bajo. El render
  // ancla al registro del PROPIO bajo con techo duro (que no se salga de bajo).
  function aplicarSongThemeCitaBajo(midiClip, meta = {}) {
    if (!tema || !audibleActivo()) return false;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    const startBar = compasDeLaCancionQueToca(meta.startBar);
    const durationBars = Math.max(1, Math.round(Number(meta.durationBars) || 1));
    const totalMacro = totalBarsMacro();
    for (let idx = 0; idx < durationBars; idx += 1) {
      const barAbs = startBar + idx;
      if (faseDeCompas(barAbs) !== 'peak') continue;
      if (idx + tema.anchoBars > durationBars) continue;
      const claveSeccion = claveDeLaSeccion('citabajo', barAbs, totalMacro);
      if ((contadorAudible[claveSeccion] || 0) >= 1) continue; // el bajo lo dice UNA vez (D3)
      const notasCita = renderizarTema(midiClip, meta, idx, { nombre: 'cita-cruzada-bajo', factor: 1, techoAbsoluto: 62 });
      if (!notasCita.length) continue;
      const desde = idx * STEPS();
      const hasta = desde + tema.anchoBars * STEPS();
      midiClip.notes = midiClip.notes
        .filter((n) => !(Number(n.startStep) >= desde && Number(n.startStep) < hasta))
        .concat(notasCita);
      contadorAudible[claveSeccion] = 1;
      apariciones.push({ bar: barAbs, fase: 'peak', transformacion: 'cita-cruzada-bajo', modo: 'audible' });
      if (window.AutoDJCompositionTrace?.recordLayerEvents) {
        window.AutoDJCompositionTrace.recordLayerEvents('SongTheme', 1, { section: 'peak:cita-cruzada-bajo:audible' });
      }
      if (window.__songThemeStats) window.__songThemeStats.inyectadas += 1;
      return true;
    }
    return false;
  }

  // PLAN — una vez por ciclo desde run-bar, con la fase macro y el compás.
  function aplicarSongThemeShadow(ctx = {}) {
    const fase = String(ctx.phase || 'groove').toLowerCase();
    const currentBar = Math.max(0, Number(ctx.currentBar) || 0);
    const cycleBars = Math.max(4, Number(ctx.cycleBars) || Number(window.state?.autoComposerBars) || 8);

    if (fase !== faseAnterior) { contadorFase[fase] = 0; faseAnterior = fase; }
    // v2: trazar la curva emocional 1×/ciclo (mismo canal que las capas) — el
    // eval y los snapshots ven la dramaturgia planificada junto a lo que sonó.
    if ((window.EmotionDirector?.atBar)
        && window.AutoDJCompositionTrace?.recordLayerEvents) {
      const curva = window.EmotionDirector.atBar(currentBar);
      window.AutoDJCompositionTrace.recordLayerEvents('EmotionCurve', 1, {
        section: curva.fase + ':t' + curva.tension + ':d' + curva.densidad + ':m' + curva.memoria,
      });
    }
    if (!tema) {
      if (/^(peak|final|outro)$/.test(fase)) capturaCerrada = true;
      return;
    }

    const trat = TRATAMIENTOS[fase];
    if (!trat) return;
    // F2-F4: groove/build/peak/break/outro ya SUENAN de verdad (la inyección
    // registra apariciones modo:'audible') → el shadow no los planifica en
    // paralelo. Solo intro/final siguen siendo plan-fantasma.
    if (audibleActivo() && VARIANTES_AUDIBLES[fase]) return;
    // Compases candidatos dentro del ciclo, por tratamiento: el build enuncia en
    // secuencia (0,2,4); el resto una vez en la frontera fuerte; el eco del break
    // se coloca a mitad de ciclo (donde INTENTIONAL_REST ya abre hueco).
    const offsets = fase === 'build' ? [0, 2, 4]
      : fase === 'break' ? [Math.floor(cycleBars / 2)]
      : [0];
    for (const off of offsets) {
      const usadas = contadorFase[fase] || 0;
      const bar = currentBar + off;
      if (usadas >= (trat.porSeccion || 1)) {
        const esp = trat.esporadicas;
        if (esp && fase === 'groove' && (bar - ultimoBarConTema) >= esp.cadaBars) {
          registrar(bar, fase, esp.transformacion);
        }
        continue;
      }
      if (fase !== 'build' && bar - ultimoBarConTema < 2) continue;
      registrar(bar, fase, trat.transformacion);
      if (trat.citaCruzada && usadas === 0) {
        apariciones.push({ bar, fase, transformacion: 'cita-cruzada-bajo', modo: 'shadow' });
        if (window.AutoDJCompositionTrace?.recordLayerEvents) {
          window.AutoDJCompositionTrace.recordLayerEvents('SongThemeShadow', 1, { section: fase + ':cita-bajo' });
        }
      }
    }
  }

  function registrar(bar, fase, transformacion) {
    contadorFase[fase] = (contadorFase[fase] || 0) + 1;
    ultimoBarConTema = bar;
    apariciones.push({ bar, fase, transformacion, modo: 'shadow' });
    if (apariciones.length > 400) apariciones = apariciones.slice(-200);
    if (window.AutoDJCompositionTrace?.recordLayerEvents) {
      window.AutoDJCompositionTrace.recordLayerEvents('SongThemeShadow', 1, { section: fase + ':' + transformacion });
    }
  }

  function resetSongTheme() {
    // Archivo por canción (F1: leer planes de canciones YA terminadas en snapshots).
    if (tema) {
      const hist = window.__songThemeHistory || (window.__songThemeHistory = []);
      hist.push({ tema: { ...tema }, apariciones: apariciones.slice() });
      if (hist.length > 10) hist.splice(0, hist.length - 10);
    }
    tema = null;
    apariciones = [];
    contadorFase = {};
    faseAnterior = '';
    ultimoBarConTema = -10;
    capturaCerrada = false;
    contadorAudible = {};
    inyeccionesRegistradas = {};
    ultimoBarAudible = -10;
    introAnticipoHecho = false;
    citasDeIntro = 0;
    ultimoBarCitaIntro = -99;
    compasesCitadosEnIntro.clear();
  }

  function songThemeInfo() {
    return { tema: tema ? { ...tema } : null, apariciones: apariciones.slice() };
  }

  window.observeSongThemeLeadClip = observeSongThemeLeadClip;
  window.applySongThemeAudible = aplicarSongThemeAudible;
  window.applySongThemeBassQuote = aplicarSongThemeCitaBajo;
  window.applySongThemeShadow = aplicarSongThemeShadow;
  window.resetSongTheme = resetSongTheme;
  window.songThemeInfo = songThemeInfo;
})();
