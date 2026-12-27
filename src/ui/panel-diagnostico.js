/**
 * PANEL DE DIAGNÓSTICO EN VIVO — qué está haciendo el motor MIENTRAS suena.
 * ============================================================================
 * El proyecto tiene ~250 herramientas (92 auditores, 107 evals, 57 guardianes) y ninguna
 * contesta la pregunta que de verdad se hace uno escuchando: "¿por qué suena así AHORA?".
 * Todas miran el código en frío o vuelcan una ficha a posteriori. El 2026-09-04 eso costó
 * una tarde entera: `production-fx` llevaba SEMANAS muerto por un ReferenceError que se
 * tragaba un catch, y ninguna sonda lo dijo.
 *
 * Y hay una razón más fina, que es la que da forma a este panel: UN NÚMERO SIN SU CONTEXTO
 * ENGAÑA. Ese mismo día leí "arp a 0,09 de volumen" y lo di por bug gordo — era una ficha
 * tomada en fase BREAK, donde bajar capas es justo lo que debe pasar. En build el mismo arp
 * está a 0,69. Por eso aquí NADA se muestra suelto: el fader va con su fase, las notas van
 * con su generador, y los defectos van con el compás en que ocurrieron.
 *
 * Se abre con ?diagnostico=1 y vive DENTRO de la app a propósito: es la única forma de ver
 * esto en el MÓVIL, que es donde se escucha de verdad y donde no hay consola que abrir.
 *
 * Cuatro pestañas:
 *   SUENA     — por pista: notas escritas, fader real, y si es AUDIBLE. Con la fase al lado.
 *   SALUD     — cortes de audio medidos en vivo, estado del contexto, nodos, fallos.
 *   MÚSICA    — género, cara, escala, progresión, fase, y quién escribe cada pista.
 *   DEFECTOS  — fuera de escala, racimos (semitono dentro del mismo acorde), choques.
 *
 * Y un botón de AUTOCOMPROBACIÓN: cada detector se prueba contra un caso fabricado del que
 * se sabe la respuesta. Una sonda que nadie ha probado no es una medida, es una opinión —
 * y este proyecto ya ha pagado varias veces el "guardián que aprueba sin mirar".
 *
 * Knobs: ?diagnostico=1 lo abre · window.PANEL_DIAGNOSTICO = false lo desactiva del todo.
 */
(function () {
  'use strict';

  const UMBRAL_AUDIBLE = 0.12;      // por debajo de esto, una pista con notas no se oye
  const REFRESCO_MS = 900;
  const CORTE_SEGUNDOS = 0.05;      // desfase reloj-audio que ya cuenta como corte

  const estado = {
    abierto: false,
    pestana: 'temazo',
    cortes: 0,
    peorCorte: 0,
    relojAudio: null,
    relojPared: null,
    timerRefresco: null,
    timerCortes: null,
  };

  // ── utilidades pequeñas ───────────────────────────────────────────────────
  const num = (v, def = 0) => (Number.isFinite(Number(v)) ? Number(v) : def);
  const dos = (v) => num(v).toFixed(2);
  const esc = (t) => String(t == null ? '' : t).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));

  function ventana() { return (typeof window !== 'undefined') ? window : {}; }
  function elEstado() { return ventana().state || {}; }
  function pasosPorCompas() { return num(ventana().STEPS, 16); }

  /** Compás que suena ahora mismo. */
  function compasActual() {
    return Math.floor(num(elEstado().playbackStepCounter) / pasosPorCompas());
  }

  /** La fase macro y la sección, que son el CONTEXTO sin el cual los faders mienten. */
  /**
   * La tónica REAL con la que componen los generadores. Y esto no es un detalle: el motor
   * usa en todas partes `autoComposerPhraseRoot + autoComposerKeyShift`, y el panel usaba
   * solo la primera. Con una canción transpuesta, la vara de medir quedaba desplazada N
   * semitonos y TODAS las pistas salían con un 25-51 % de notas "fuera de escala" a la vez
   * (informe real de asiandub, 2026-09-04). Cuando fallan seis generadores a la vez, no
   * fallan seis generadores: falla el metro. Segunda vez que este panel da un número falso;
   * de ahí que la tónica se calcule en UN sitio y todos tiren de aquí.
   */
  function tonicaViva() {
    const st = elEstado();
    return num(st.autoComposerPhraseRoot, 48) + num(st.autoComposerKeyShift, 0);
  }

  function faseYSeccion() {
    const st = elEstado();
    // Fuera de las bandas nadie escribe la sección en el estado (el informe de psytrance del 09-11 decía
    // "sección —"): se pregunta al contexto de arreglo, que desde FormaPorSecciones es la forma que suena.
    let seccionDelArreglo = null;
    try {
      const w = ventana();
      if (typeof w.getArrangementContextForStep === 'function') seccionDelArreglo = (w.getArrangementContextForStep(Number(st.playbackStepCounter) || 0).section || {}).name;
    } catch (err) { seccionDelArreglo = null; }
    return {
      fase: String(st.autoComposerMacroPhase || '—'),
      seccion: String(st.autoComposerBandSection || st.arrangementSection || seccionDelArreglo || '—'),
    };
  }

  /** Clips con notas que están sonando o han sonado, agrupados por pista. */
  function clipsPorPista() {
    const w = ventana();
    const clips = (w.arrangementState && Array.isArray(w.arrangementState.clips)) ? w.arrangementState.clips : [];
    const midi = w.midiClips || {};
    const porPista = new Map();
    for (const clip of clips) {
      if (!clip || !clip.midiClipId) continue;
      const mc = midi[clip.midiClipId];
      if (!mc || !Array.isArray(mc.notes) || !mc.notes.length) continue;
      const pista = String(clip.trackId || '?');
      if (!porPista.has(pista)) porPista.set(pista, { pista, clips: 0, notas: 0, generadores: new Set(), notasCrudas: [] });
      const fila = porPista.get(pista);
      fila.clips += 1;
      fila.notas += mc.notes.length;
      const traza = clip.__compositionTrace || {};
      if (traza.generator) fila.generadores.add(String(traza.generator));
      // SECCIÓN CON LA QUE SE COMPUSO el clip (2026-09-07, synthwave: el plan de capas veta
      // pad/arp/stab en el groove y el informe los enseñaba a 1,0 — el plan lee la sección
      // del arreglo y el panel la fase macro: dos relojes; sin publicar la del clip no se
      // puede saber cuál de los dos miente).
      if (traza.section) (fila.secciones || (fila.secciones = new Set())).add(String(traza.section).toLowerCase());
      for (const n of mc.notes) {
        fila.notasCrudas.push({
          origen: n.__origen || null,   // sello del generador de bajo (raiz/quinta/tercera/pedal/aprox/otra/post)
          pitch: Math.round(num(n.pitch)),
          paso: num(n.startStep),
          // DURACIÓN (2026-09-17): sin ella, la fluidez medía el hueco entre ATAQUES y un órgano
          // tenido (un acorde por compás) daba "huecos 100 %" sin un solo silencio — el aviso que
          // el usuario cazó en el panel con el Hammond de rock.
          dura: num(n.durationSteps, 1),
          compas: num(clip.startBar) + Math.floor(num(n.startStep) / pasosPorCompas()),
          // El desplazamiento fino con el que SUENA la nota: dos notas en el mismo paso con
          // microShift distinto no se oyen a la vez (es un mordente, no un acorde).
          micro: num(n.microShift, 0),
        });
      }
    }
    return [...porPista.values()];
  }

  /** Volumen real del canal, tal y como lo ve el motor. */
  function faderDe(pista) {
    const canales = elEstado().channels || {};
    const canal = canales[pista];
    if (!canal) return null;
    if (canal.muted === true) return 0;
    const v = Number(canal.volume);
    return Number.isFinite(v) ? v : null;
  }

  // ── DETECTORES ────────────────────────────────────────────────────────────
  // Cada uno recibe datos y devuelve hallazgos. Se escriben como funciones PURAS sobre
  // notas para poder probarlos con casos fabricados (ver autocomprobar): un detector que
  // solo funciona contra el motor vivo no se puede verificar, y entonces no se sabe si mide.

  /**
   * HISTORIAL DE FADER POR PISTA. La trampa está documentada en el proyecto desde el
   * 2026-08-10: "eval:balance mide en un INSTANTE, así que una pista apagada en ese momento
   * sale MUDA aunque suene en otras secciones. Para distinguir 'muda de verdad' de 'apagada
   * ahora' hay que SEGUIR EL FADER EN EL TIEMPO, nunca fiarse de una foto".
   *
   * El panel caía justo en ella: marcaba NO-SE-OYE al lead de house en el peak por una foto
   * de 0,04, cuando quien pone esos ceros es SectionOrchestration Y LO HACE A PROPÓSITO (no
   * todo suena en todas las secciones). Ahora se acumula en cada refresco, y solo se acusa a
   * una pista si lleva callada la MAYORÍA del tiempo que lleva mirándose.
   */
  const historialDeFader = new Map();   // pista → { muestras, callada }

  function anotarFader(pista, fader) {
    if (fader === null) return;
    if (!historialDeFader.has(pista)) historialDeFader.set(pista, { muestras: 0, callada: 0 });
    const registro = historialDeFader.get(pista);
    registro.muestras += 1;
    if (fader < UMBRAL_AUDIBLE) registro.callada += 1;
  }

  /** Porcentaje del tiempo observado que la pista ha estado por debajo del umbral. */
  function porcentajeCallada(pista) {
    const registro = historialDeFader.get(pista);
    if (!registro || registro.muestras < 3) return null;   // sin muestras no se opina
    return Math.round((registro.callada / registro.muestras) * 100);
  }

  /** Pistas que escriben notas y no se oyen. El umbral va con su FASE: en un break, bajar es correcto. */
  function detectarCapadas(filas, umbral) {
    const hallazgos = [];
    for (const fila of filas) {
      const fader = faderDe(fila.pista);
      if (fader === null || !fila.notas) continue;
      anotarFader(fila.pista, fader);
      if (fader < (Number.isFinite(umbral) ? umbral : UMBRAL_AUDIBLE)) {
        hallazgos.push({ pista: fila.pista, fader, notas: fila.notas, callada: porcentajeCallada(fila.pista) });
      }
    }
    return hallazgos;
  }

  // Las varas de medir viven en panel-medidores.js (el panel rozaba su tope de tamaño y
  // conviene poder leerlas juntas: son lo que más ha fallado). Si el módulo no está, se
  // devuelve algo inocuo en vez de romper el panel entero: un diagnóstico a medias sigue
  // sirviendo, un panel que no pinta no sirve de nada.
  const medidores = () => (typeof window !== 'undefined' && window.PanelMedidores) || null;
  const detectarRacimos = (notas) => (medidores() ? medidores().detectarRacimos(notas) : []);
  const detectarFuraDeEscala = (notas, grados, tonica) => (medidores() ? medidores().detectarFuraDeEscala(notas, grados, tonica) : []);
  const medirRegistro = (notas) => (medidores() ? medidores().medirRegistro(notas) : null);
  const medirRepeticion = (notas) => (medidores() ? medidores().medirRepeticion(notas) : 0);
  const medirFluidez = (notas) => (medidores() ? medidores().medirFluidez(notas) : 0);

  /**
   * Los grados con los que se juzga "fuera de escala". Y aquí hay una trampa que me costó
   * dar un dato FALSO al usuario (2026-09-04): dije "el bajo de ambient toca un 67 % de
   * notas fuera" y no era verdad. En este motor conviven TRES fuentes de escala que no
   * coinciden, medidas en la misma sesión:
   *     getAutoComposerScaleIntervals(null)   → [0,3,7,10]        ← ¡cuatro notas: un ACORDE!
   *     getAutoComposerScaleIntervals(perfil) → [0,2,3,5,7,10,12] ← la que usa el snap del bajo
   *     gradosArmonicosVivos()                → [0,2,3,5,7,8,10]
   * El mismo bajo salía con 77 %, 30 % o 17 % de notas fuera según con cuál se comparara.
   * Un panel que mide contra una lista de cuatro notas convierte cualquier melodía normal
   * en una alarma.
   *
   * Se usa `gradosArmonicosVivos` y, si falla, NO se mide: mejor un guion que un número
   * inventado. La discrepancia de fondo es un problema del motor, no del panel, y merece
   * arreglarse en su sitio.
   */
  function gradosVivos() {
    const w = ventana();
    try {
      // Componer y medir no piden la misma vara: sobre pentatónica se compone con cinco notas
      // a propósito, pero juzgar contra cinco convierte cualquier nota de paso en un error
      // (seis pistas al 46-64 % en un informe real). El porqué, en escala-canonica.js.
      if (typeof w.gradosParaJuzgarAfinacion === 'function') {
        const madre = w.gradosParaJuzgarAfinacion('panel');
        if (Array.isArray(madre) && madre.length >= 6) return madre;
      }
      if (typeof w.gradosArmonicosVivos === 'function') {
        const grados = w.gradosArmonicosVivos('panel');
        if (Array.isArray(grados) && grados.length >= 5) return grados;
      }
      // Menos de cinco grados no es una escala: es un acorde. No se juzga con eso.
      if (typeof w.getAutoComposerScaleIntervals === 'function') {
        const respaldo = w.getAutoComposerScaleIntervals(null);
        if (Array.isArray(respaldo) && respaldo.length >= 5) return respaldo;
      }
    } catch (error) { if (w.RedDeFallos) w.RedDeFallos.avisar(error, 'panel: leer la escala viva'); }
    return null;
  }

  // ── SALUD: cortes de audio medidos en vivo ────────────────────────────────
  /**
   * Un "corte" es que el reloj del AudioContext se quede atrás del reloj de pared: el motor
   * no llegó a tiempo y el sonido se arrastra. Es exactamente lo que se oye como "se
   * ralentiza". Se mide comparando ambos relojes cada 100 ms; no cuesta nada y no toca audio.
   */
  function arrancarMedidorDeCortes() {
    if (estado.timerCortes) return;
    estado.timerCortes = setInterval(() => {
      const ctx = ventana().audioCtx;
      if (!ctx || ctx.state !== 'running') { estado.relojAudio = null; return; }
      const ahoraAudio = ctx.currentTime;
      const ahoraPared = performance.now() / 1000;
      if (estado.relojAudio !== null) {
        const desfase = (ahoraPared - estado.relojPared) - (ahoraAudio - estado.relojAudio);
        if (desfase > CORTE_SEGUNDOS) {
          estado.cortes += 1;
          estado.peorCorte = Math.max(estado.peorCorte, desfase);
        }
      }
      estado.relojAudio = ahoraAudio;
      estado.relojPared = ahoraPared;
    }, 100);
  }

  function salud() {
    const w = ventana();
    const ctx = w.audioCtx;
    // El censo de nodos expone getStats(), no total(): `liveSources` son las voces vivas
    // ahora mismo y `createsPerSec` el ritmo al que el motor crea nodos. Las dos cifras son
    // las que delatan un motor que se ahoga, que es la queja "le falta CPU".
    let censo = null;
    try {
      if (w.AudioNodeCensus && typeof w.AudioNodeCensus.getStats === 'function') censo = w.AudioNodeCensus.getStats();
    } catch (error) {
      if (w.RedDeFallos) w.RedDeFallos.avisar(error, 'panel: censo de nodos');
    }
    // SATURACIÓN: el panel medía NOTAS pero nunca la SEÑAL, así que "suena sucio y
    // distorsionado" no lo detectaba nada (pregunta literal del usuario: "¿lo detecta el
    // panel?" — no, no lo detectaba). El motor ya tiene el medidor fiable, post-limitador:
    // nearCeilingPct = % de muestras pegadas al techo, y `saturating` cuando él mismo lo
    // declara. Estaba ahí sin que el diagnóstico lo mirase.
    let saturacion = null;
    try {
      if (w.SaturationMonitor && typeof w.SaturationMonitor.getStats === 'function') {
        const st = w.SaturationMonitor.getStats();
        if (st && st.running) saturacion = st;
      }
    } catch (error) { if (w.RedDeFallos) w.RedDeFallos.avisar(error, 'panel: leer la saturación'); }

    let senal = null;
    try {
      if (w.PanelSenal && typeof w.PanelSenal.getStats === 'function') {
        const st = w.PanelSenal.getStats();
        if (st && st.running) senal = st;
      }
    } catch (error) { if (w.RedDeFallos) w.RedDeFallos.avisar(error, 'panel: leer la señal'); }

    return {
      senal,
      saturacion,
      build: String(w.__BUILD__ || '?'),
      contexto: ctx ? ctx.state : 'sin contexto',
      sampleRate: ctx ? ctx.sampleRate : '—',
      latencia: ctx ? +num(ctx.baseLatency).toFixed(4) : '—',
      cortes: estado.cortes,
      peorCorte: +estado.peorCorte.toFixed(3),
      // El planificador se mide a sí mismo: un resync es literalmente "la música se
      // ralentizó y hubo que saltar al presente". Es más fino que comparar relojes, porque
      // lo cuenta el propio motor en el sitio donde le pasa.
      lagMs: (w.SchedulerSalud ? w.SchedulerSalud.ultimoLagMs : '—'),
      peorLagMs: (w.SchedulerSalud ? w.SchedulerSalud.peorLagMs : '—'),
      resyncs: (w.SchedulerSalud ? w.SchedulerSalud.resyncs : '—'),
      resyncsCriticos: (w.SchedulerSalud ? w.SchedulerSalud.criticos : '—'),
      vocesVivas: (censo && Number.isFinite(censo.liveSources)) ? censo.liveSources : '—',
      vocesPico: (censo && Number.isFinite(censo.peakLiveSources)) ? censo.peakLiveSources : '—',
      nodosPorSegundo: (censo && Number.isFinite(censo.createsPerSec)) ? censo.createsPerSec : '—',
      censoInstalado: !!(censo && censo.installed),
      memoriaMB: (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : '—'),
      fallos: (w.RedDeFallos ? w.RedDeFallos.fallos() : []),
    };
  }

  // ── INTERFAZ ──────────────────────────────────────────────────────────────
  function fila(celdas, cabecera) {
    const etiqueta = cabecera ? 'th' : 'td';
    return '<tr>' + celdas.map((c) => `<${etiqueta}>${c}</${etiqueta}>`).join('') + '</tr>';
  }

  function pintarSuena() {
    const { fase, seccion } = faseYSeccion();
    const filas = clipsPorPista().sort((a, b) => b.notas - a.notas);
    const capadas = detectarCapadas(filas);
    let html = `<p class="ctx">fase <b>${esc(fase)}</b> · sección <b>${esc(seccion)}</b> · compás ${compasActual()}`
      + `<br><span class="nota">Un fader bajo NO es un fallo por sí solo: en un break las capas bajan a propósito. `
      + `Míralo siempre con la fase de arriba.</span></p>`;
    html += '<table>' + fila(['pista', 'notas', 'clips', 'fader', 'MIDI', 'estado', 'quién escribe'], true);
    for (const f of filas) {
      const fader = faderDe(f.pista);
      const capada = capadas.some((c) => c.pista === f.pista);
      const callada = porcentajeCallada(f.pista);
      const estadoTexto = fader === null ? '<span class="gris">sin canal</span>'
        : !capada ? '<span class="bien">suena</span>'
          // Apagada AHORA no es apagada SIEMPRE: quien pone estos ceros es la orquestación
          // por secciones, y lo hace a propósito. Solo se acusa si lleva callada la mayoría
          // del rato observado.
          : (callada !== null && callada >= 70) ? `<span class="mal">CALLADA ${callada}% del rato</span>`
            : `<span class="aviso">baja ahora${callada === null ? '' : ' (' + callada + '% del rato)'}</span>`;
      // El registro, en rojo cuando la MITAD de lo que toca vive por encima de do5: ahí es
      // donde una sierra corta y donde "suena alto" suele ser altura, no ganancia.
      const reg = medirRegistro(f.notasCrudas);
      const claseReg = !reg ? 'gris' : reg.pctAgudo >= 50 ? 'mal' : reg.pctAgudo >= 25 ? 'aviso' : '';
      const textoReg = reg
        ? `<span class="${claseReg}">${reg.mediana}/${reg.maximo}</span> <span class="gris">${reg.pctAgudo}%&gt;72</span>`
        : '<span class="gris">—</span>';
      html += fila([esc(f.pista), f.notas, f.clips, fader === null ? '—' : dos(fader),
        textoReg, estadoTexto, esc([...f.generadores].join(', ') || '—')]);
    }
    return html + '</table><p class="nota">MIDI = mediana/máximo de lo que toca la pista, y cuánto vive por encima de do5 (72). "Suena estridente" suele ser REGISTRO, no volumen: sin esta columna no lo veía ninguna medida del panel.</p>';
  }

  function pintarSalud() {
    const s = salud();
    let html = '<table>'
      + fila(['build', esc(s.build)]) + fila(['contexto', esc(s.contexto) + ' · ' + s.sampleRate + ' Hz'])
      + fila(['latencia base', s.latencia])
      + fila(['voces vivas', s.vocesVivas + ' <span class="gris">(pico ' + s.vocesPico + ')</span>'])
      + fila(['nodos creados/s', s.nodosPorSegundo
        + (s.censoInstalado ? ''
          : ' <button id="panelDiagCenso" type="button">medir voces</button>'
            + ' <span class="gris">(el censo envuelve cada nodo: se instala solo si lo pides)</span>')])
      + fila(['memoria JS', s.memoriaMB + ' MB'])
      + fila(['CORTES medidos', (s.cortes > 0 ? '<span class="mal">' + s.cortes + '</span>' : '<span class="bien">0</span>')
        + ' · peor salto ' + s.peorCorte + ' s'])
      + fila(['RESYNCS del planificador',
        (num(s.resyncs) > 0 ? '<span class="mal">' + s.resyncs + '</span>' : '<span class="bien">0</span>')
        + (num(s.resyncsCriticos) > 0 ? ' · <span class="mal">' + s.resyncsCriticos + ' críticos</span>' : '')
        + ' <span class="gris">(cada uno = la música saltó al presente)</span>'])
      + fila(['retraso del planificador', s.lagMs + ' ms <span class="gris">(peor ' + s.peorLagMs + ' ms · resync a partir de 320)</span>'])
      + '</table>';
    html += '<h4>Fallos capturados</h4>';
    if (!s.fallos.length) html += '<p class="bien">ninguno</p>';
    else {
      html += '<table>' + fila(['tipo', 'sitio', 'veces', 'mensaje'], true);
      for (const f of s.fallos.slice(0, 12)) {
        html += fila([esc(f.tipo), esc(f.sitio), f.veces, esc(String(f.mensaje).slice(0, 90))]);
      }
      html += '</table>';
    }
    return html;
  }

  function pintarMusica() {
    const st = elEstado();
    const { fase, seccion } = faseYSeccion();
    const grados = gradosVivos();
    const receta = st.autoComposerSongRecipe || {};
    return '<table>'
      + fila(['género', esc(st.autoComposerGenre || '—')])
      + fila(['cara', esc(receta.name || receta.subgenre || '—')])
      + fila(['escala', esc(st.autoComposerScale || '—') + ' · tónica ' + tonicaViva()
        + (num(st.autoComposerKeyShift, 0) ? ' <span class="gris">(raíz ' + num(st.autoComposerPhraseRoot, '—') + ' + transporte ' + num(st.autoComposerKeyShift, 0) + ')</span>' : '')])
      + fila(['grados vivos', Array.isArray(grados) ? grados.join(', ') : '—'])
      + fila(['fase / sección', esc(fase) + ' / ' + esc(seccion)])
      + fila(['compás', compasActual()])
      + fila(['canción nº', num(st.autoComposerSongCounter, '—')])
      + '</table>';
  }

  function pintarDefectos() {
    const filas = clipsPorPista();
    const grados = gradosVivos();
    const tonica = tonicaViva();
    let html = '<table>' + fila(['pista', 'racimos', 'fuera de escala', 'repetición'], true);
    for (const f of filas.sort((a, b) => b.notas - a.notas)) {
      const racimos = detectarRacimos(f.notasCrudas);
      const fuera = detectarFuraDeEscala(f.notasCrudas, grados, tonica);
      const rep = medirRepeticion(f.notasCrudas);
      const pctFuera = f.notas ? Math.round((fuera.length / f.notas) * 100) : 0;
      html += fila([
        esc(f.pista),
        racimos.length ? `<span class="mal">${racimos.length}</span> <span class="gris">${esc(racimos.slice(0, 2).map((r) => r.par).join(' '))}</span>` : '0',
        (pctFuera > 20 ? '<span class="mal">' : '<span>') + pctFuera + '%</span> <span class="gris">(' + fuera.length + ')</span>',
        (rep > 0.8 ? '<span class="mal">' : rep < 0.05 ? '<span class="aviso">' : '<span>') + rep + '</span>',
      ]);
    }
    html += '</table><p class="nota">Racimo = dos notas a semitono en el MISMO golpe y la MISMA pista: '
      + 'un acorde mordiéndose. Repetición 1 = bucle; 0 = nada vuelve, y entonces la música "no se te queda".</p>';
    return html;
  }

  function pintarPruebas() {
    const modulo = ventana().PanelPruebas;
    if (!modulo) return '<p class="nota">PanelPruebas no está cargado (src/ui/panel-pruebas.js).</p>';
    const pruebas = modulo.correr(ayudasParaLaNota());
    const fallan = pruebas.filter((p) => !p.ok).length;
    let html = `<p>${pruebas.length - fallan} de ${pruebas.length} detectores responden bien a un caso conocido.</p>`;
    html += '<table>' + fila(['detector', 'resultado', 'caso'], true);
    for (const p of pruebas) {
      html += fila([esc(p.nombre), p.ok ? '<span class="bien">OK</span>' : '<span class="mal">FALLA</span>', esc(p.detalle)]);
    }
    return html + '</table><p class="nota">Se prueban las dos direcciones: que cacen el defecto Y que NO griten '
      + 'con material limpio. Un detector que dice "sí" siempre acertaría la mitad de las veces sin medir nada.</p>';
  }


  // Los medidores que el panel presta a PanelTemazo. Se pasan en vez de re-implementarlos
  // allí: una sola definición del detector de racimos, la que la pestaña PRUEBAS verifica.
  function ayudasParaLaNota() {
    return { clipsPorPista, gradosVivos, tonicaViva, salud, faseYSeccion, faderDe, detectarCapadas,
      detectarRacimos, detectarFuraDeEscala, medirRepeticion, medirRegistro, medirFluidez, compasActual, num, esc, fila, ventana,
      elEstado, porcentajeCallada };
  }

  function informeParaPegar() {
    const modulo = ventana().PanelRegistro;
    return modulo ? modulo.informe(ayudasParaLaNota()) : "PanelRegistro no está cargado.";
  }

  function copiarInforme(boton) {
    const texto = informeParaPegar();
    const avisar = (mensaje) => { boton.textContent = mensaje; setTimeout(() => { boton.textContent = 'copiar informe'; }, 1800); };
    try {
      // El portapapeles necesita permiso y contexto seguro; si no lo hay, se cae al textarea
      // seleccionable, que en móvil es lo único que funciona de todas formas.
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(() => avisar('copiado ✓'), () => mostrarParaCopiar(texto, boton));
        return;
      }
      mostrarParaCopiar(texto, boton);
    } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'panel: copiar informe');
      mostrarParaCopiar(texto, boton);
    }
  }

  function mostrarParaCopiar(texto, boton) {
    const cuerpo = document.getElementById('panelDiagCuerpo');
    if (!cuerpo) return;
    cuerpo.innerHTML = '<p class="nota">No se pudo copiar solo. Selecciona y copia:</p>';
    const area = document.createElement('textarea');
    area.readOnly = true;
    area.value = texto;
    area.style.cssText = 'width:100%;height:44vh;background:#0b0f14;color:#dbe6f2;border:1px solid #2f3b4a;font:11px/1.4 ui-monospace,monospace';
    cuerpo.appendChild(area);
    area.focus(); area.select();
    if (boton) boton.textContent = 'selecciona y copia';
  }

  // ── MONTAJE ───────────────────────────────────────────────────────────────
  const PESTANAS = [
    ['temazo', 'TEMAZO', () => (ventana().PanelTemazo
      ? ventana().PanelTemazo.pintar(ayudasParaLaNota())
      : '<p class="nota">PanelTemazo no está cargado (src/ui/panel-temazo.js).</p>')],
    ['suena', 'SUENA', pintarSuena],
    ['salud', 'SALUD', pintarSalud],
    ['musica', 'MÚSICA', pintarMusica],
    ['defectos', 'DEFECTOS', pintarDefectos],
    ['pruebas', 'PRUEBAS', pintarPruebas],
    ['director', 'DIRECTOR', pintarDirector],
  ];

  // DIRECTOR (2026-09-08): el mando vive en DirectorUI (portada y aquí, el mismo HTML). El panel
  // solo le presta el hueco: se monta al pintar la pestaña y él mismo se refresca sin pisar lo
  // que se escribe. Devuelve null para que refrescar() no toque el cuerpo (ver refrescar).
  function pintarDirector() {
    const cuerpo = document.getElementById('panelDiagCuerpo');
    if (!cuerpo) return '<p class="nota">sin cuerpo</p>';
    if (!window.DirectorUI) return '<p class="nota">DirectorUI no cargado.</p>';
    if (!document.getElementById('panelDiagDirector')) {
      cuerpo.innerHTML = '<div id="panelDiagDirector"></div>';
      window.DirectorUI.montarEn('panelDiagDirector', { conEmpujes: true });
    } else {
      window.DirectorUI.refrescarTodos(false);
    }
    return null;
  }

  const CSS = `
    #panelDiag{position:fixed;right:0;bottom:0;z-index:2147483647;width:min(560px,100vw);
      max-height:70vh;overflow:auto;background:#11151c;color:#dbe6f2;border-top:2px solid #2f8fd8;
      border-left:2px solid #2f8fd8;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;padding:8px 10px 12px}
    #panelDiag h4{margin:12px 0 4px;font-size:12px;color:#8fc4ea}
    #panelDiag table{border-collapse:collapse;width:100%;margin:4px 0}
    #panelDiag th,#panelDiag td{border-bottom:1px solid #232a35;padding:3px 6px;text-align:left;vertical-align:top}
    #panelDiag th{color:#8fc4ea;font-weight:600}
    #panelDiag .mal{color:#ff7b7b;font-weight:700}
    #panelDiag .bien{color:#7fdca0}
    #panelDiag .aviso{color:#ffd479}
    #panelDiag .gris{color:#7d8a9b}
    #panelDiag .ctx{margin:2px 0 6px;color:#cfe3f5}
    #panelDiag .nota{color:#7d8a9b;font-size:11px}
    #panelDiag .temazo{margin:6px 0 2px;font-size:38px;line-height:1;font-weight:700}
    #panelDiag .temazoVer{font-size:13px;font-weight:600;color:#8fc4ea;margin-left:8px}
    #panelDiag nav{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px}
    #panelDiag nav button{background:#1b222c;color:#dbe6f2;border:1px solid #2f3b4a;
      border-radius:4px;padding:4px 8px;cursor:pointer;font:inherit}
    #panelDiag nav button[aria-current="true"]{background:#2f8fd8;color:#08111a;font-weight:700}
    #panelDiagCopiar{margin-left:auto;border-color:#3d6b45;color:#9fe8b6}
    #panelDiagCajaNegra{border-color:#3d566b;color:#9fcbe8}
    /* El ✕ va SOBRE la barra de pestañas y con hueco reservado: sin z-index ni padding, el
       botón "copiar informe" se le montaba encima y quedaba intocable — el panel se veía pero
       no había manera de cerrarlo (reportado el 2026-09-05). Fondo propio para que se lea
       aunque caiga sobre un botón. */
    #panelDiagCerrar{position:absolute;top:4px;right:6px;z-index:3;background:#11151c;border:1px solid #2f3b4a;
      border-radius:4px;color:#dbe6f2;font-size:14px;line-height:1;cursor:pointer;padding:4px 7px}
    #panelDiagCerrar:hover{background:#2f8fd8;color:#0b0e13}
    #panelDiag nav{padding-right:34px}
    #panelDiagMotivo:not([hidden]){width:100%;display:flex;gap:4px;flex-wrap:wrap;margin-top:4px}
    #panelDiagMotivo button{background:#26313f;border-color:#3d4c5e}
    #panelDiagMotivo input{flex:1;min-width:160px;background:#0b0e13;color:#dbe6f2;border:1px solid #2f3b4a;border-radius:4px;padding:3px 6px;font:inherit}
    /* Botón de acceso: discreto hasta que lo buscas. En móvil es la ÚNICA puerta al panel
       (no hay barra de direcciones cómoda para escribir ?diagnostico=1 con la música dada). */
    #panelDiagAbrir{position:fixed;right:8px;bottom:8px;z-index:2147483647;width:34px;height:34px;
      border-radius:50%;border:1px solid #2f8fd8;background:#11151ccc;color:#8fc4ea;font-size:15px;
      line-height:1;cursor:pointer;opacity:.45;transition:opacity .15s}
    #panelDiagAbrir:hover,#panelDiagAbrir:focus{opacity:1}
  `;

  /**
   * Dónde colgar el panel. NO siempre es `body`: la pantalla de Ravero entra en PANTALLA
   * COMPLETA (`escenario.requestFullscreen()` en simple-mode), y un elemento en fullscreen
   * se pinta en la TOP LAYER — todo lo que no sea descendiente suyo queda detrás, con
   * cualquier z-index. El panel tiene el z-index más alto del proyecto (2147483646) y aun
   * así desaparecía: no era una guerra de números, era otra capa del navegador.
   */
  /**
   * DÓNDE SE CUELGA EL PANEL. No siempre vale `document.body`, y por dos motivos distintos:
   *
   *  - PANTALLA COMPLETA: el elemento en fullscreen se pinta en el "top layer", que ignora
   *    el z-index de todo lo demás. Un panel `fixed` colgado del body queda DETRÁS, por alto
   *    que sea su z-index.
   *  - MODO AUTODJ/RAVERO (2026-09-05): `simple-mode.js` aplica
   *    `body.sm-active > *:not(#simpleMode) { visibility: hidden !important; }`, así que todo
   *    hijo directo del body que no sea suyo se vuelve INVISIBLE. El panel seguía montado y
   *    funcionando, pero no se veía, no se veía su botón, y por eso tampoco se podía cerrar:
   *    los tres síntomas que reportó el usuario eran esta única regla.
   *
   * En ambos casos la solución es la misma: colgarse del contenedor que manda en ese momento.
   */
  function contenedorDelPanel() {
    try {
      const pantallaCompleta = document.fullscreenElement || document.webkitFullscreenElement;
      if (pantallaCompleta) return pantallaCompleta;
      const simple = document.getElementById('simpleMode');
      if (simple && document.body && document.body.classList.contains('sm-active')) return simple;
      return document.body;
    } catch (error) { return document.body; }
  }

  /**
   * AL FRENTE DE LA RADIO (2026-09-26, desde el móvil: "no puedo darle al panel porque su botón
   * queda oculto tras una capa"). La radio monta su fondo a pantalla completa con z-index
   * 2147483646 y su tarjeta con 2147483647 —el máximo que existe—, y lo hace DESPUÉS de que el
   * panel se haya montado con ?diagnostico=1. El botón iba a 2147483645: debajo del fondo. Ahora
   * panel y botón van también al máximo, y a igualdad de z-index pinta encima el que va DETRÁS
   * en el documento: por eso, cada vez que alguien cuelga algo nuevo del contenedor, lo nuestro
   * vuelve al final. Solo se mueve si hay algo ajeno detrás, así que no entra en bucle.
   */
  function traerAlFrente() {
    const nuestros = ['panelDiag', 'panelDiagAbrir'];
    for (const id of nuestros) {
      const nodo = document.getElementById(id);
      if (!nodo || !nodo.parentNode) continue;
      let siguiente = nodo.nextElementSibling;
      while (siguiente && nuestros.includes(siguiente.id)) siguiente = siguiente.nextElementSibling;
      if (siguiente) nodo.parentNode.appendChild(nodo);
    }
  }

  /** Al entrar o salir de pantalla completa hay que RE-ANCLAR lo que esté abierto. */
  function reanclar() {
    const destino = contenedorDelPanel();
    for (const id of ['panelDiagCss', 'panelDiag', 'panelDiagAbrir']) {
      const nodo = document.getElementById(id);
      if (!nodo) continue;
      // La hoja de estilos va al <head> del documento salvo que estemos en fullscreen: ahí
      // se cuelga del propio contenedor para que el panel se vea con sus estilos.
      const padre = (id === 'panelDiagCss' && destino === document.body) ? document.head : destino;
      if (nodo.parentNode !== padre) padre.appendChild(nodo);
    }
  }

  function montarHoja() {
    if (document.getElementById('panelDiagCss')) return;
    const hoja = document.createElement('style');
    hoja.id = 'panelDiagCss';
    hoja.textContent = CSS;
    (contenedorDelPanel() === document.body ? document.head : contenedorDelPanel()).appendChild(hoja);
  }

  function montar() {
    if (document.getElementById('panelDiag')) return;
    montarHoja();

    const caja = document.createElement('section');
    caja.id = 'panelDiag';
    caja.setAttribute('aria-label', 'Panel de diagnóstico del motor');
    const cerrar = document.createElement('button');
    cerrar.id = 'panelDiagCerrar';
    cerrar.textContent = '✕';
    cerrar.setAttribute('aria-label', 'Cerrar el panel de diagnóstico');
    cerrar.addEventListener('click', () => cerrarPanel());
    const nav = document.createElement('nav');
    for (const [clave, etiqueta] of PESTANAS) {
      const boton = document.createElement('button');
      boton.textContent = etiqueta;
      boton.dataset.pestana = clave;
      boton.addEventListener('click', () => { estado.pestana = clave; refrescar(); });
      nav.appendChild(boton);
    }
    const copiar = document.createElement('button');
    // ⚑ MARCAR: el usuario oye algo raro y sella ESE instante con todos sus números. Sin
    // esto, cuando copia el informe la canción ya cambió de fase o de cara y lo que llega es
    // el estado de DESPUÉS — el motivo de que varias quejas suyas se hayan investigado a
    // ciegas. Su oído dice CUÁNDO; el registro dice QUÉ estaba pasando entonces.
    const marcar = document.createElement('button');
    marcar.id = 'panelDiagMarcar';
    marcar.textContent = '⚑ marcar esto';
    marcar.title = 'Sella este instante (lo que suena AHORA) para el informe';
    // LA MARCA PREGUNTA QUÉ OYES (2026-09-06). Todas las marcas de la sesión eran automáticas:
    // el usuario decía "suena sucio" en el chat y el dato llegaba separado de la foto. Ahora,
    // al pulsar ⚑, aparece una fila con cuatro palabras rápidas y un campo libre; la foto se
    // sella al elegir, con esa palabra dentro. Sin diálogo modal: un prompt() bloquea la
    // página (y a la extensión del navegador con ella).
    const filaMotivo = document.createElement('div');
    filaMotivo.id = 'panelDiagMotivo';
    filaMotivo.hidden = true;
    const sellar = (motivo) => {
      const hecha = (ventana().PanelRegistro && ventana().PanelRegistro.marcar(motivo)) || null;
      marcar.textContent = hecha ? '⚑ marcado ✓' : '⚑ sin datos';
      filaMotivo.hidden = true;
      setTimeout(() => { marcar.textContent = '⚑ marcar esto'; }, 1800);
    };
    for (const palabra of ['sucio', 'estridente', 'vacío', 'desafinado', 'chasquido', 'aburrido']) {
      const chip = document.createElement('button');
      chip.textContent = palabra;
      chip.addEventListener('click', () => sellar(palabra));
      filaMotivo.appendChild(chip);
    }
    const libre = document.createElement('input');
    libre.type = 'text'; libre.placeholder = 'o escribe qué oyes y pulsa Intro';
    libre.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && libre.value.trim()) { sellar(libre.value.trim()); libre.value = ''; } });
    filaMotivo.appendChild(libre);
    marcar.addEventListener('click', () => {
      filaMotivo.hidden = !filaMotivo.hidden;
      if (!filaMotivo.hidden) libre.focus();
    });
    copiar.id = 'panelDiagCopiar';
    copiar.textContent = 'copiar informe';
    copiar.title = 'Copia todo el estado para pegarlo de una vez';
    copiar.addEventListener('click', () => copiarInforme(copiar));
    // CAJA NEGRA (2026-11-17, el usuario: «pon un botón en el informe para guardar una copia de la caja negra»):
    // cortes, bloqueos, fallos, semáforo y memoria de la sesión, en un archivo. Es la única salida en el móvil
    // y en la web publicada, donde no hay consola ni servidor de desarrollo que la recoja.
    const cajaNegra = document.createElement('button');
    cajaNegra.id = 'panelDiagCajaNegra';
    cajaNegra.textContent = 'guardar caja negra';
    cajaNegra.title = 'Guarda en un archivo lo que la caja negra ha apuntado: cortes, bloqueos, fallos y memoria';
    cajaNegra.addEventListener('click', async () => {
      const caja = ventana().CajaNegraDelMotor;
      const resultado = caja ? await caja.guardarCopia() : 'fallo';
      cajaNegra.textContent = { compartida: 'compartida ✓', descargada: 'descargada ✓', copiada: 'copiada al portapapeles ✓' }[resultado] || 'no se pudo guardar';
      setTimeout(() => { cajaNegra.textContent = 'guardar caja negra'; }, 2200);
    });
    // VEREDICTOS (frente 1 del plan 2026-09-08, "el oído que aprende"): tres botones que guardan
    // el gusto JUNTO a la foto de la canción (build, cara, plan, TEMAZO y ejes) en localStorage.
    // `Veredictos.resumen()` cruza; `Veredictos.exportar()` saca el JSON para calibrar-vara.js.
    const filaVeredicto = document.createElement('span');
    filaVeredicto.id = 'panelDiagVeredicto';
    filaVeredicto.title = 'Guarda tu veredicto de ESTA canción junto a sus números';
    for (const [signo, etiqueta, ayuda] of [['+', '👍', 'me gusta / mejor'], ['=', '😐', 'igual / correcta'], ['-', '👎', 'no me gusta / peor']]) {
      const b = document.createElement('button');
      b.textContent = etiqueta; b.title = ayuda; b.dataset.veredicto = signo;
      b.addEventListener('click', () => {
        const hecho = ventana().Veredictos ? ventana().Veredictos.guardar(signo, '', ayudasParaLaNota()) : null;
        const antes = b.textContent; b.textContent = hecho ? '✓' : '·';
        setTimeout(() => { b.textContent = antes; }, 1200);
      });
      filaVeredicto.appendChild(b);
    }
    // ENLACE (frente 3): la URL que reproduce esta canción (género, nº, plan manual, build).
    const enlace = document.createElement('button');
    enlace.id = 'panelDiagEnlace';
    enlace.textContent = 'copiar enlace';
    enlace.title = 'Copia la URL que vuelve a esta canción (misma receta, forma y plan)';
    enlace.addEventListener('click', () => { if (ventana().EnlaceDeCancion) ventana().EnlaceDeCancion.copiar(enlace); });
    // QUEDADA (2026-10-08): el mismo enlace con hora; quien lo abra ve la cuenta atrás y arranca a la vez.
    const quedada = document.createElement('button');
    quedada.id = 'panelDiagQuedada';
    quedada.textContent = 'quedada';
    quedada.title = 'Copia el enlace de esta canción con una hora acordada: todos arrancan a la vez';
    quedada.addEventListener('click', () => { if (ventana().Quedada) ventana().Quedada.abrirPanel(); });
    nav.appendChild(marcar);
    nav.appendChild(filaVeredicto);
    nav.appendChild(enlace);
    nav.appendChild(quedada);
    nav.appendChild(copiar);
    nav.appendChild(cajaNegra);
    nav.appendChild(filaMotivo);
    const cuerpo = document.createElement('div');
    cuerpo.id = 'panelDiagCuerpo';
    caja.append(cerrar, nav, cuerpo);
    contenedorDelPanel().appendChild(caja);
    estado.abierto = true;
    arrancarMedidorDeCortes();
    refrescar();
    estado.timerRefresco = setInterval(refrescar, REFRESCO_MS);
  }

  function refrescar() {
    const cuerpo = document.getElementById('panelDiagCuerpo');
    if (!cuerpo) return;
    for (const boton of document.querySelectorAll('#panelDiag nav button')) {
      boton.setAttribute('aria-current', String(boton.dataset.pestana === estado.pestana));
    }
    const entrada = PESTANAS.find((x) => x[0] === estado.pestana) || PESTANAS[0];
    try {
      // Las PRUEBAS no se refrescan solas: son caras y su resultado no cambia solo.
      if (estado.pestana === 'pruebas' && cuerpo.dataset.pruebasHechas === '1') return;
      const html = entrada[2]();
      if (html !== null && html !== undefined) cuerpo.innerHTML = html;   // null = "no me pises" (cuadro del autor en edición)
      cuerpo.dataset.pruebasHechas = estado.pestana === 'pruebas' ? '1' : '0';
      // El censo de nodos NO se instala solo: envuelve cada AudioNode que crea el motor, así
      // que es caro y se pide a mano. `?nodecensus=1` no existe —el flag real es
      // window.AUDIO_NODE_CENSUS=true ANTES de cargar—, y desde un panel eso ya no llega a
      // tiempo. Este botón usa install(), que sí funciona en caliente.
      const botonCenso = document.getElementById('panelDiagCenso');
      if (botonCenso) {
        botonCenso.addEventListener('click', () => {
          try {
            if (window.AudioNodeCensus && typeof window.AudioNodeCensus.install === 'function') {
              window.AudioNodeCensus.install();
              refrescar();
            }
          } catch (error) {
            if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'panel: instalar el censo de nodos');
          }
        });
      }
    } catch (error) {
      cuerpo.textContent = 'el panel falló al pintar: ' + ((error && error.message) || error);
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'panel de diagnóstico: pintar ' + estado.pestana);
    }
  }

  /** Botón flotante: el acceso sin escribir nada en la URL, y el único que sirve en móvil. */
  function montarBoton() {
    if (document.getElementById('panelDiagAbrir')) return;
    const boton = document.createElement('button');
    boton.id = 'panelDiagAbrir';
    boton.textContent = '◉';
    boton.title = 'Diagnóstico del motor (o ?diagnostico=1)';
    boton.setAttribute('aria-label', 'Abrir el panel de diagnóstico del motor');
    boton.addEventListener('click', () => { if (estado.abierto) cerrarPanel(); else abrirPanel(); });
    contenedorDelPanel().appendChild(boton);
  }

  function abrirPanel() {
    // El registro empieza a acumular en cuanto se abre el panel: a partir de aquí el informe
    // deja de ser una foto y pasa a contar toda la sesión.
    try {
      if (ventana().PanelRegistro) ventana().PanelRegistro.arrancar(ayudasParaLaNota());
      // La escucha de la SEÑAL (chasquidos, suelo, bloqueos) sólo mientras el panel está abierto.
      if (ventana().PanelSenal) ventana().PanelSenal.start();
    } catch (error) { if (ventana().RedDeFallos) ventana().RedDeFallos.avisar(error, 'panel: arrancar el registro'); }
    if (!document.getElementById('panelDiag')) {
      // El CSS del botón vive en la misma hoja que la del panel: hay que montar antes.
      montar();
    }
    montarBoton();
  }
  function cerrarPanel() {
    const caja = document.getElementById('panelDiag');
    if (caja) caja.remove();
    if (estado.timerRefresco) { clearInterval(estado.timerRefresco); estado.timerRefresco = null; }
    estado.abierto = false;
  }

  // El medidor de cortes arranca SIEMPRE que el panel esté permitido, aunque no se abra: si
  // solo contara desde que abres el panel, los cortes de los primeros minutos —los que se
  // oyen al empezar a escuchar— no existirían para nadie.
  if (window.PANEL_DIAGNOSTICO !== false) {
    arrancarMedidorDeCortes();
    try {
      const pedido = /[?&]diagnostico=1/.test(String(window.location && window.location.search));
      const arrancar = () => {
        montarHoja();
        montarBoton();          // el botón está SIEMPRE: sin él, en móvil no hay puerta
        if (pedido) abrirPanel();
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar, { once: true });
      else arrancar();
      document.addEventListener('fullscreenchange', reanclar);
      document.addEventListener('webkitfullscreenchange', reanclar);
      // Entrar o salir del modo AutoDJ no dispara ningún evento propio: lo único observable
      // es que el body gana o pierde la clase `sm-active`. Se vigila esa clase y se re-ancla,
      // o el panel se quedaría colgado del body y volvería a ser invisible.
      try {
        const vigilante = new MutationObserver(reanclar);
        vigilante.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        // Y lo que se cuelgue DESPUÉS del body (el fondo y la tarjeta de la radio) no lo tapa.
        const vigilanteDeCapas = new MutationObserver(traerAlFrente);
        vigilanteDeCapas.observe(document.body, { childList: true });
      } catch (error) { if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'panel: vigilar el modo simple'); }
    } catch (error) {
      if (window.RedDeFallos) window.RedDeFallos.avisar(error, 'panel de diagnóstico: leer la URL');
    }
  }

  window.PanelDiagnostico = {
    abrir: abrirPanel,
    cerrar: cerrarPanel,
    // También desde consola: window.PanelDiagnostico.informe() devuelve el mismo bloque que
    // copia el botón, por si es más cómodo leerlo ahí.
    informe: informeParaPegar,
    ayudas: ayudasParaLaNota,
    refrescar,   // para Veredictos.guardar desde consola (foto con TEMAZO)
    // (la autocomprobación se fue a src/ui/panel-pruebas.js; aquí quedaba la referencia
    // colgando y tiraba el módulo entero al cargar — ReferenceError, panel muerto)
    salud,
    datos: { clipsPorPista, faderDe, faseYSeccion, compasActual, gradosVivos },
    detectores: { detectarCapadas, detectarRacimos, detectarFuraDeEscala, medirRepeticion },
  };
})();
