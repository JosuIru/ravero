/**
 * LA SECCIÓN DE METALES — ataque en bloque, emisión respetada y caída al soltar.
 * ============================================================================
 * EL HUECO, medido el 2026-09-09 cruzando las fichas de `npm run audita` con el tiempo que
 * tarda en hablar cada banco: la pista `brass` la escribe la ruta genérica (ClipNotes /
 * PatternFallback) en DIEZ géneros —blues, bossanova, classical, funk, fusion, gospel,
 * orchestral, rnb, salsa y ska—, o sea material prestado de otra pista. Reggae y salsa ya
 * tenían su idioma (HornsDeReggae, MonaDeSalsa); el resto, nada.
 *
 * Y encima, el mismo defecto que se cazó en el violín celta: **el trombón tarda 178 ms en
 * llegar al 70 % de su pico** (la trompa 215, la trompeta stab 251) y ska le escribía notas de
 * **100 ms**. Una nota más corta que la emisión del instrumento no suena a metal: suena a
 * soplido cortado. Por eso ska —cuya seña es la sección de vientos al frente— sonaba mal.
 *
 * LO QUE HACE UNA SECCIÓN DE METALES, y aquí no existía:
 *  · ATACA EN BLOQUE. Dos o tres voces con el MISMO ritmo (homorritmia), no líneas
 *    independientes: la segunda voz a una tercera diatónica por debajo y, en las secciones
 *    gordas, la tercera a la sexta. Un metal solo no es una sección.
 *  · RESPETA SU EMISIÓN. Ninguna nota baja del tiempo que el instrumento tarda en hablar
 *    (`EMISION_MS` por banco, medido, con un margen): antes de acortar un golpe se QUITA.
 *  · CAE AL SOLTAR (fall-off). En los remates, la nota se va hacia abajo: se escribe como una
 *    gracia descendente pegada al final, que es como el motor ya expresa un gesto de altura.
 *  · Y PUNTÚA, NO CANTA. Figuras cortas por familia (el stab de ska en el contratiempo, el
 *    shout de gospel en la cadencia, el pad de metales de la orquesta) que entran, rematan y
 *    se callan. El plan de capas ya decide EN QUÉ SECCIÓN suenan; esto decide QUÉ tocan.
 *
 * Silencio deliberado = clip vacío firmado, nunca `false`: devolver false deja que la ruta
 * genérica escriba encima (la lección de la moña de salsa).
 *
 * Knob de lectura: SECCION_DE_METALES a false en consola devuelve la ruta genérica.
 * METALES_SHOUT_FINAL a false: la misma figura también en el clímax final (ver «el shout chorus»).
 */
(function () {
  'use strict';

  // Géneros que NO tienen ya su propio idioma de metales (reggae/ska-jamaicano lo tiene por
  // HornsDeReggae; salsa por MonaDeSalsa, que sigue mandando donde llega).
  const GENEROS = /^(blues|bossanova|classical|funk|funkrock|fusion|gospel|orchestral|rnb|ska|latin|soul|jazz)$/;

  // Tiempo hasta el 70 % del pico, MEDIDO sobre los bancos publicados (2026-09-09). Es el suelo
  // de duración de cualquier golpe: por debajo, el metal no ha hablado todavía.
  const EMISION_MS = {
    trombone: 178, tuba: 168, 'french-horn': 215, 'french-horn-swell': 142,
    'trumpet-stab': 251, trumpet: 90, 'trumpet-stac': 60, sax: 70, 'sax-tenor': 70,
  };
  function emisionDe(banco) {
    const b = String(banco || '').toLowerCase();
    // LA CLAVE MÁS LARGA PRIMERO (2026-09-11): 'french-horn' casaba antes que 'french-horn-swell', así
    // que el valor del swell no se leía nunca. Y un metal que no esté en la tabla usa el ataque MEDIDO
    // de su ficha (FichasDeInstrumento, medido desde el inicio del archivo) antes que el suelo a ciegas.
    for (const k of Object.keys(EMISION_MS).sort((x, y) => y.length - x.length)) if (b.includes(k)) return EMISION_MS[k];
    const medido = ((window.FichasDeInstrumento || {}).MATERIAL || {})[b];
    if (medido && Number(medido.ataque70) > 0) return Number(medido.ataque70);
    return 120;   // metal desconocido: el suelo prudente
  }

  // Figuras por familia. `pasos` = dónde entra cada golpe (rejilla de 16); `dur` en pasos;
  // `caida` = si el golpe termina en fall-off. Todas homorrítmicas: la sección ataca junta.
  const FIGURAS = {
    // SKA / 2-tone: el stab en el contratiempo, corto y arriba. Es la seña del género.
    ska: [
      { pasos: [2, 6, 10, 14], dur: 2, caida: false, grados: [0, 2] },
      { pasos: [2, 6, 12], dur: 2, caida: true, grados: [0, 2, 4] },
      { pasos: [6, 10, 14], dur: 2, caida: false, grados: [0, 2] },
    ],
    // FUNK: el "hit" en el uno y una respuesta sincopada. Corto, seco, con caída.
    funk: [
      { pasos: [0, 7], dur: 2, caida: true, grados: [0, 2, 4] },
      { pasos: [0, 6, 11], dur: 2, caida: true, grados: [0, 2] },
      { pasos: [3, 10], dur: 3, caida: false, grados: [0, 2, 4] },
    ],
    // FUSIÓN POR BANDO (2026-09-17, "dale carácter"): la sección de fusión tocaba la figura FUNK en las
    // dieciséis caras — el fósil electro-funk que el usuario nunca pidió. Cada bando habla su idioma:
    // MÁQUINA (EBM, industrial-rock, hard techno, digital hardcore, jungle industrial, dark techno): puñetazo mecánico en corcheas,
    // una sola altura, sin caída — la sección es otra pieza de la máquina.
    maquina: [
      { pasos: [0, 3, 6, 8, 11, 14], dur: 1, caida: false, grados: [0] },
      { pasos: [0, 2, 4, 6, 8, 10, 12, 14], dur: 1, caida: false, grados: [0, 4] },
    ],
    // RIFF (big beat, crossover, French electro): hits de rock que dibujan el riff, con la quinta de potencia.
    riff: [
      { pasos: [0, 3, 6, 10], dur: 2, caida: false, grados: [0, 4] },
      { pasos: [0, 6, 8, 14], dur: 2, caida: true, grados: [0, 4] },
    ],
    // HIPNÓTICO (big beat psicodélico): una nota a contratiempo que no cambia — el trance está en la insistencia.
    hipnotico: [
      { pasos: [2, 6, 10, 14], dur: 1, caida: false, grados: [0] },
      { pasos: [3, 7, 11, 15], dur: 1, caida: false, grados: [4] },
    ],
    // GOSPEL: el shout final — acordes largos que crecen, no puñetazos.
    gospel: [
      { pasos: [0, 8], dur: 7, caida: false, grados: [0, 2, 4] },
      { pasos: [0], dur: 14, caida: false, grados: [0, 2, 4] },
    ],
    // SOUL / RNB (Philly, Motown): respuestas cortas al final de la frase.
    soul: [
      { pasos: [10, 14], dur: 3, caida: true, grados: [0, 2] },
      { pasos: [12], dur: 4, caida: true, grados: [0, 2, 4] },
    ],
    // ORQUESTAL / CINE / CLÁSICA: la sección sostiene y crece; nada de stabs.
    orquesta: [
      { pasos: [0], dur: 15, caida: false, grados: [0, 4] },
      { pasos: [0, 8], dur: 7, caida: false, grados: [0, 2, 4] },
    ],
    // JAZZ / BOSSA: el kick de big band, escaso y a contratiempo.
    jazz: [
      { pasos: [7], dur: 3, caida: true, grados: [0, 2, 4] },
      { pasos: [3, 11], dur: 2, caida: false, grados: [0, 2] },
    ],
  };
  const FAMILIA = {
    ska: 'ska', funk: 'funk', funkrock: 'funk', fusion: 'funk', gospel: 'gospel', soul: 'soul', rnb: 'soul',
    orchestral: 'orquesta', classical: 'orquesta', blues: 'soul',
    jazz: 'jazz', bossanova: 'jazz', latin: 'funk',
  };

  // La figura de la sección de FUSIÓN sale del bando de la cara (ver FIGURAS.maquina/riff/hipnotico).
  // Rave, outrun y cine crecen como sección (orquesta); electro-funk y las almas de banda siguen en funk.
  function familiaDeFusion() {
    if (typeof window.getActiveSongRecipe !== 'function') return 'funk';
    let cara = '';
    try { cara = String((window.getActiveSongRecipe() || {}).subgenre || '').toLowerCase(); } catch (e) { return 'funk'; }
    if (/^(ebm|indusrock|riffsaturado|hardtek|digitalduro|indusjungle|raiztribal|rabia)$/.test(cara)) return 'maquina';
    if (/^(bigbeat|electrofrances)$/.test(cara)) return 'riff';
    if (/^(rave|sintenocturno|cine|art)$/.test(cara)) return 'orquesta';
    if (/^psicobeat$/.test(cara)) return 'hipnotico';
    return 'funk';
  }

  function semillaDeLaCancion() {
    const st = window.state || {};
    const cancion = Number(st.autoComposerSongCounter) || 0;
    const tonica = Number(st.autoComposerPhraseRoot) || 48;
    return ((cancion * 2654435761) ^ (tonica * 2246822519)) >>> 0;
  }
  function enElPico() {
    const fase = String((window.state || {}).autoComposerMacroPhase || '').toLowerCase();
    return /peak|final|drop|chorus/.test(fase);
  }

  // EL BUILD NO ERA NI PICO NI VALLE, Y SE LE TRATABA COMO VALLE (2026-09-12). La
  // respiración de abajo solo conoce dos estados: en el pico el metal toca 3 de cada 4
  // compases, y FUERA de él uno de cada cuatro. El build caía en "fuera", así que un
  // build —que por definición es lo que crece hacia el drop— tenía la MISMA densidad de
  // metales que la intro.
  //
  // Medido en tres géneros con eval:hambruna, cada uno con su plan de capas distinto:
  // brass con 7 de 12 clips VACÍOS en jazz, 7 de 12 en funk y 7 de 13 en ska. Misma
  // proporción con planes distintos = el defecto está aquí, en el escritor, no en los
  // planes. Y en jazz es incoherente además con el plan de capas nuevo, que declara al
  // metal PROTAGONISTA del build mientras el escritor le daba un compás de cada cuatro.
  //
  // No se asciende el build a pico (eso sería el cambio ancho y arriesgado en doce
  // géneros): se le da un estado INTERMEDIO, 2 de cada 4 compases. El arco sigue
  // existiendo —valle 1, build 2, pico 3— y ahora el build construye de verdad.
  function enElBuild() {
    const fase = String((window.state || {}).autoComposerMacroPhase || '').toLowerCase();
    return /build|rise|prechorus|pre-chorus/.test(fase);
  }

  // EL TEMA A DOS VIENTOS (2026-10-17, jazz). El reparto declarado en band-composer-data es el del hard bop:
  // el TEMA lo tocan los dos vientos juntos y en el SOLO la trompeta calla. La orquestación lo cumplía (fader del
  // metal abierto en el tema, a cero en el solo) pero este escritor no: en las tres canciones del arnés el metal
  // daba UN golpe por frase de cuatro compases en el tema y seguía puntuando en el solo, con el fader a cero —
  // 3 notas por compás compuestas para nadie. Fuera del pico (que en jazz es el solo), la trompeta dobla la
  // melodía del saxo (`guitar_lead`) nota a nota, al unísono o a la octava —la que caiga en su registro—. Sin
  // cuantizar a escala: misma clase de altura exacta, que es lo que se midió como seguro (el unísono cuantizado
  // del maqam se iba a un semitono). Sellado como doblado: el mantenimiento lo rehace si el saxo cambia.
  // Knob: window.JAZZ_TEMA_A_DOS_VIENTOS = false (vuelven los golpes de big band).
  const PISTA_DEL_SAXO = 'guitar_lead';
  function temaADosVientos(midiClip, clip, suelo, spb, traceComposition) {
    if (typeof window.getClipsForTrack !== 'function' || !window.midiClips) return false;
    const compasDeEsteClip = Math.round(Number(clip.startBar) || 0);
    const clipDelSaxo = (window.getClipsForTrack(PISTA_DEL_SAXO) || []).find((c) => {
      const inicio = Math.round(Number(c.startBar) || 0);
      return compasDeEsteClip >= inicio && compasDeEsteClip < inicio + Math.max(1, Math.round(Number(c.durationBars) || 1));
    });
    const midiDelSaxo = clipDelSaxo && clipDelSaxo.midiClipId != null ? window.midiClips[clipDelSaxo.midiClipId] : null;
    if (!midiDelSaxo || !Array.isArray(midiDelSaxo.notes)) return false;
    const largo = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1))) * spb;
    const desfase = (Math.round(Number(clipDelSaxo.startBar) || 0) - compasDeEsteClip) * spb;
    const delSaxo = midiDelSaxo.notes
      .filter((nota) => nota && Number.isFinite(Number(nota.pitch)))
      .map((nota) => ({ pitch: Math.round(Number(nota.pitch)), inicio: (Number(nota.startStep) || 0) + desfase,
        dur: Math.max(1, Math.round(Number(nota.durationSteps) || 1)), vel: Number(nota.velocity) || 80 }))
      .filter((nota) => nota.inicio >= 0 && nota.inicio < largo)
      .sort((a, b) => a.inicio - b.inicio);
    if (delSaxo.length < 3) return false;
    // La octava que deja la mediana del tema más cerca del centro cómodo de la trompeta (Sol4 ≈ 67-70).
    const alturas = delSaxo.map((nota) => nota.pitch).sort((a, b) => a - b);
    const mediana = alturas[alturas.length >> 1];
    const desplazamiento = [0, 12, -12, 24].reduce((mejor, candidato) => {
      const fuera = (d) => alturas.filter((p) => p + d < 55 || p + d > 82).length;
      const coste = (d) => fuera(d) * 100 + Math.abs(mediana + d - 69);
      return coste(candidato) < coste(mejor) ? candidato : mejor;
    }, 0);
    const mk = (p, inicio, dur, vel) => (typeof window.createMidiNote === 'function'
      ? window.createMidiNote(p, inicio, dur, vel) : { pitch: p, startStep: inicio, durationSteps: dur, velocity: vel, selected: false });
    const notas = [];
    for (let i = 0; i < delSaxo.length; i += 1) {
      const nota = delSaxo[i];
      const altura = nota.pitch + desplazamiento;
      if (altura < 55 || altura > 82) continue;   // fuera de la trompeta: esa nota la canta el saxo solo
      // La emisión del metal: una nota que no le da tiempo a hablar se QUITA (no se acorta: ver cabecera).
      const siguiente = delSaxo[i + 1] ? delSaxo[i + 1].inicio : largo;
      if (siguiente - nota.inicio < suelo) continue;
      notas.push(mk(altura, nota.inicio, Math.min(Math.max(nota.dur, suelo), siguiente - nota.inicio), Math.round(nota.vel * 0.84)));
    }
    if (notas.length < 3) return false;
    midiClip.notes = notas;
    midiClip.length = largo;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    midiClip.__dobladoDeClip = String(midiDelSaxo.id || clipDelSaxo.midiClipId || '');
    midiClip.__dobladoDeVersion = Number(midiDelSaxo.modifiedAt) || 0;
    if (typeof traceComposition === 'function') traceComposition({ generator: 'SeccionDeMetales', role: 'tema-a-dos-vientos' });
    return true;
  }

  // EL REMATE DE LA SECCIÓN (2026-10-28): cómo suelta el aire el último golpe de la frase.
  //  · 'caida' (fall): la nota se descuelga varios semitonos mientras se apaga. Las figuras que
  //    ya llevaban `caida` (ska, funk, riff, soul, jazz).
  //  · 'subida' (doit): la nota se escapa hacia arriba al soltar. Es el gesto del shout de big
  //    band y del coro de metales de gospel, así que solo en el último estribillo, y solo ahí.
  const FAMILIAS_QUE_SUBEN = /^(gospel|soul|jazz)$/;
  const contadorDeRemates = { caida: 0, subida: 0 };
  function remateDelGolpe(figura, paso, dur, familia, enElShoutFinal) {
    if (dur < 2 || paso !== figura.pasos[figura.pasos.length - 1]) return null;
    if (enElShoutFinal && FAMILIAS_QUE_SUBEN.test(familia)) return 'subida';
    return figura.caida ? 'caida' : null;
  }

  /**
   * Toca el remate sobre la afinación de una voz de muestra (lo llama trigger-one-shot con el
   * `detune` de la fuente). La curva no es una rampa recta: el labio suelta poco a poco y luego
   * se va (caída que acelera, ~x²); la subida arranca rápida y se frena (~x^0,6). Acaba donde se
   * apaga la nota, así que lo último del deslizamiento ya va dentro del release: se oye el
   * gesto, no la nota de llegada. Profundidades moderadas y algo de azar entre voces, para que
   * la sección se descuelgue junta pero no como una sola garganta.
   */
  function tocarRemate(afinacion, { tipo, tiempo, duracion, finDeNota, centsBase = 0, azar = () => (window.AzarDeAudio ? window.AzarDeAudio.tirar() : 0.5) } = {}) {
    if (!afinacion || (tipo !== 'caida' && tipo !== 'subida')) return false;
    const inicio = tiempo + Math.max(0.06, Number(duracion) * (tipo === 'caida' ? 0.55 : 0.7));
    const fin = Math.max(inicio + 0.08, Number(finDeNota) || inicio + 0.25);
    const profundidad = tipo === 'caida' ? -(380 + azar() * 240) : (250 + azar() * 150);
    const forma = tipo === 'caida' ? 2 : 0.6;
    try {
      afinacion.setValueAtTime(centsBase, inicio);
      for (const fraccion of [0.25, 0.5, 0.75, 1]) {
        afinacion.linearRampToValueAtTime(centsBase + profundidad * Math.pow(fraccion, forma), inicio + (fin - inicio) * fraccion);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'SeccionDeMetales.tocarRemate'); return false; }
    contadorDeRemates[tipo] += 1;
    return true;
  }

  // EL INVITADO NO ES UNA SECCIÓN (2026-10-29, el usuario en fusión cine-breaks: «el panflute suena
  // muy alto y silbidos sueltos… son los metales; luego entró el acordeón en la misma pista y tocaba
  // igual»). En fusión la voz invitada del cruce (flauta de pan del alma andina, acordeón de cumbia,
  // oud, sitar, cello…) OCUPA la pista `brass` (genre-track-instrument-map: vozInvitada manda), y
  // esta sección le escribía stabs en bloque con caída al soltar sin mirar qué instrumento había:
  // una flauta de pan picando golpes de metal son silbidos sueltos. La regla de la casa ya estaba
  // escrita en refresh-managed-clip-midi: «el rol melódico debe mirar el INSTRUMENTO asignado, no
  // solo el nombre del track». Con invitado, la sección cede a la ruta genérica, que escribe una
  // línea cantable; los metales de máquina de las caras sin cruce siguen siendo sección.
  function cedeAlInvitadoDeFusion(traceComposition) {
    if (typeof window.getActiveSongRecipe !== 'function') return false;
    let invitado = '';
    try { invitado = String((window.getActiveSongRecipe() || {}).vozInvitada || ''); } catch (e) { return false; }
    if (!invitado) return false;
    if (typeof traceComposition === 'function') traceComposition({ generator: 'SeccionDeMetales', role: 'cede-al-invitado', invitado });
    return true;
  }

  // DONDE LA ESTRUCTURA CALLA A LOS METALES, NO ESCRIBEN (2026-12-28, lector `silencio-pegado`, censo de 6 canciones:
  // jazz.brass con 26-38 compases escritos a fader 0 en el solo). El reparto de hard bop de la estructura deja la
  // trompeta fuera del solo A PROPÓSITO (el tema a dos vientos, el solo para el solista) y la orquestación pone su canal
  // a cero, pero la sección seguía escribiendo ahí sus golpes: notas que nadie oye y que el lector no distingue de un
  // cero pegado. Misma pregunta que el pad de banda, el Hammond y la segunda voz, a la autoridad que pone el fader
  // (SectionOrchestration.quitarNotasCalladas, con una nota de sonda por compás): si calla el clip ENTERO se entrega
  // vacío (devolver false dejaría que la ruta genérica le escribiera notas igual). Solo en géneros con estructura de banda.
  function callaPorSeccion(midiClip, clip, genero, pista, traceComposition) {
    const banda = window.BandComposer || window._autoDjBandComposer;
    if (typeof window.SectionOrchestration?.quitarNotasCalladas !== 'function' || !banda?.isBandGenre?.(genero)) return false;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const sondaPorCompas = Array.from({ length: compases }, (_, compas) => ({ startStep: compas * pasosPorCompas }));
    if (window.SectionOrchestration.quitarNotasCalladas(sondaPorCompas, genero, pista, Math.max(0, Math.round(Number(clip.startBar) || 0)), compases, pasosPorCompas) !== 0) return false;
    midiClip.notes = [];
    midiClip.length = compases * pasosPorCompas;
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') traceComposition({ generator: 'SeccionDeMetales', role: 'calla-por-seccion' });
    return true;
  }

  function generarSeccionDeMetales(midiClip, contexto) {
    const { clip, trackLower, chordRootPerBarForClip, traceComposition, acordeDiatonicoDesde } = contexto || {};
    if (!midiClip || !clip) return false;
    // LAS MADERAS NO SON LA SECCIÓN DE METALES (2026-12-12, lector escritor-comun entre canciones): `winds` entraba aquí
    // y en clásica y orquestal tocaba los MISMOS acordes en bloque que `brass`, nota por nota, en todas las canciones
    // (82 % de células repetidas). La madera es voz que canta —así la trata refresh-managed-clip-midi y así suena ya en
    // cinematic—: se deja pasar y la escribe la ruta de voces secundarias.
    if (!/^(brass|horns|trumpet|trombone)/.test(String(trackLower || ''))) return false;
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    if (!GENEROS.test(genero)) return false;
    if (genero === 'fusion' && cedeAlInvitadoDeFusion(traceComposition)) return false;
    delete midiClip.__dobladoDeClip;   // si esta vez no dobla, que el mantenimiento no lo trate como doblado
    if (callaPorSeccion(midiClip, clip, genero, String(contexto.trackId || trackLower || '').toLowerCase(), traceComposition)) return true;
    if (genero === 'jazz' && window.JAZZ_TEMA_A_DOS_VIENTOS !== false && !enElPico()) {
      const bpmDelTema = Math.max(40, Math.min(220, Number(st.bpm) || 110));
      const bancoDelTema = String((st.channels && st.channels[String(contexto.trackId || '')] || {}).instrument || '');
      const sueloDelTema = Math.max(1, Math.ceil((emisionDe(bancoDelTema) * 1.25) / (60000 / bpmDelTema / 4)));
      if (temaADosVientos(midiClip, clip, sueloDelTema, Number(window.STEPS) || 16, traceComposition)) return true;
    }
    if (typeof acordeDiatonicoDesde !== 'function') return false;
    const familia = genero === 'fusion' ? familiaDeFusion() : (FAMILIA[genero] || 'soul');
    const spb = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const semilla = semillaDeLaCancion();
    const banco = String((st.channels && st.channels[String(contexto.trackId || '')] || {}).instrument || '');
    // Suelo de duración EN PASOS: el metal tiene que haber hablado. A 100 bpm un paso son
    // 150 ms, así que con el trombón (178 ms) el suelo son 2 pasos; con la trompeta stac, 1.
    const bpm = Math.max(40, Math.min(220, Number(st.bpm) || 110));
    const msPorPaso = 60000 / bpm / 4;
    const suelo = Math.max(1, Math.ceil((emisionDe(banco) * 1.25) / msPorPaso));
    const pico = enElPico();
    const construyendo = !pico && enElBuild();
    // LA MARCHA LLEVA EL METAL EN BLOQUE (2026-12-26, juez de caras: orchestral marcha-heroica, «trompeta + trombón + cuerda en
    // bloque, trompeta y trombón en ≥70 % de compases»; el trombón daba 48 %). Un compás de cada cuatro es la respiración de una
    // orquesta que acompaña a la cuerda; en una marcha el trombón es la fila de atrás y no para. Lo pide la receta.
    const recetaDelMetal = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const enBloque = Boolean(recetaDelMetal && recetaDelMetal.metalesEnBloque === true);
    const figuras = FIGURAS[familia] || FIGURAS.soul;
    // EL SHOUT CHORUS (2026-10-18). La figura salía de la semilla UNA vez por canción, así que el último
    // estribillo de metales era el primero calcado: en el censo de 12 géneros, 6 de las 14 «colas recicladas»
    // (24-31 compases finales sin estrenar nada) eran esta pista —funk ×3, soul, clásica ×2—. El arreglista
    // hace lo contrario: el final trae el shout, la sección cambia de figura. En el clímax final (el mismo
    // tramo en que la capa creativa relaja la verja del hook) toca la SIGUIENTE figura de su familia: mismo
    // idioma, ritmo nuevo. Knob: window.METALES_SHOUT_FINAL = false (una figura toda la canción).
    const enElShoutFinal = window.METALES_SHOUT_FINAL !== false && figuras.length > 1
      && typeof window.isSongClimax === 'function' && window.isSongClimax();
    const figura = figuras[(semilla + (enElShoutFinal ? 1 : 0)) % figuras.length];
    // LA SECCIÓN QUE RESPONDE AL GANCHO (2026-11-03, PLAN-DIEZ F6.3): en funk, soul y ska contesta en el hueco del
    // gancho en vez de tocar su figura encima. Ver metales-que-responden.js.
    const respuesta = window.MetalesQueResponden ? window.MetalesQueResponden.ganchoDelClip(midiClip, clip, genero, spb) : null;
    const notas = [];
    // Compases en los que la sección DEBÍA tocar (pasaron la respiración y tienen raíz). Si hubo
    // alguno y aun así no sale ni una nota, algo falló por dentro: se cede a la ruta genérica en
    // vez de dejar la pista muda sin rastro, que es como estuvo callada la trompeta del jazz.
    let compasesQueDebianSonar = 0;
    const mk = (p, st2, d, v) => (typeof window.createMidiNote === 'function'
      ? window.createMidiNote(p, st2, d, v)
      : { pitch: p, startStep: st2, durationSteps: d, velocity: v, selected: false });

    for (let c = 0; c < compases; c += 1) {
      const compasAbs = compasInicial + c;
      // RESPIRA: fuera del pico, la sección solo remata el último compás de cada frase de 4.
      // El BUILD es el estado intermedio (ver enElBuild): 2 de cada 4 compases, los impares
      // de la frase — así el remate del 4º compás se conserva y entra además el 2º.
      // …SALVO LA BANDA DE MARCHA (metalesEnBloque): el trombón anda con la trompeta y solo le deja sola la cabeza de la frase.
      if (enBloque) { if (!pico && (compasAbs % 4) === 0) continue; }
      else if (!pico && !construyendo && (compasAbs % 4) !== 3) continue;
      else if (construyendo && (compasAbs % 2) !== 1) continue;
      if (pico && familia !== 'orquesta' && (compasAbs % 4) === 1) continue;   // el hueco del bloque
      const base = c * spb;
      const raizDelCompas = Array.isArray(chordRootPerBarForClip)
        ? Number(chordRootPerBarForClip[c] ?? chordRootPerBarForClip[0])
        : Number(contexto.chordRootForClip);
      if (!Number.isFinite(raizDelCompas)) continue;
      compasesQueDebianSonar += 1;
      // LA ALTURA SE CONSTRUYE DESDE LOS INTERVALOS (2026-09-10). acordeDiatonicoDesde NO devuelve
      // una nota: devuelve la CALIDAD del acorde en intervalos ({ tercera, quinta, septima }), y así
      // la usan los metales de reggae y salsa y el pad de banda. Aquí se llamaba como si diera la
      // altura de un grado → Number.isFinite(objeto) era falso en TODAS las voces y la sección salía
      // vacía siempre: medido con traza, 232 de 232 clips de brass de jazz vacíos, y lo mismo en los
      // doce géneros de la sección (blues, bossa, funk, gospel, soul, ska… sin metales desde el 09-10).
      const calidadDelAcorde = acordeDiatonicoDesde(raizDelCompas, null, null) || {};
      const intervaloDeGrado = (grado) => {
        if (grado === 2) return Number.isFinite(Number(calidadDelAcorde.tercera)) ? Number(calidadDelAcorde.tercera) : 4;
        if (grado === 4) return Number.isFinite(Number(calidadDelAcorde.quinta)) ? Number(calidadDelAcorde.quinta) : 7;
        if (grado === 6) return Number.isFinite(Number(calidadDelAcorde.septima)) ? Number(calidadDelAcorde.septima) : 10;
        return 0;
      };
      // true = compás resuelto (respondido o callado a propósito): sin figura encima. false = el ska vuelve a su stab.
      if (respuesta && window.MetalesQueResponden.escribirElCompas(notas, respuesta, { compas: c, pasosPorCompas: spb, suelo, genero,
        seccion: enElShoutFinal ? 'ultimo' : (pico ? 'estribillo' : 'verso'), variante: semilla % 2, velocidadBase: pico ? 96 : 78, crearNota: mk,
        alturasDelAcorde: [0, 2, 4].map((grado) => raizDelCompas + intervaloDeGrado(grado)), remateFinal: enElShoutFinal && FAMILIAS_QUE_SUBEN.test(familia) ? 'subida' : 'caida' })) continue;
      for (const paso of figura.pasos) {
        // La duración nunca baja de la emisión del instrumento; y si no cabe en el compás,
        // el golpe SE QUITA en vez de acortarse (un metal medio hablado no es un metal).
        const dur = Math.max(figura.dur, suelo);
        if (paso + dur > spb + 2) continue;
        const velBase = pico ? 96 : 78;
        const primeraVozDelGolpe = notas.length;
        for (let v = 0; v < figura.grados.length; v += 1) {
          const grado = figura.grados[v];
          let pitch = raizDelCompas + intervaloDeGrado(grado);
          if (!Number.isFinite(pitch)) continue;
          // Registro de sección: la voz de arriba canta, las de abajo apoyan una tercera y
          // una sexta por debajo — homorritmia, mismo ataque y misma duración.
          while (pitch < 50) pitch += 12;
          while (pitch > 79) pitch -= 12;
          notas.push(mk(pitch, base + paso, dur, Math.max(28, velBase - v * 9)));
        }
        // EL REMATE, DESLIZADO Y EN BLOQUE (2026-10-28). Era una gracia suelta una tercera menor por
        // debajo, en una sola voz: se oía como una nota más, un «pip», no como la sección que se
        // descuelga. Ahora el golpe entero lleva `remate` y el sampler desliza la afinación de
        // TODAS sus voces al soltar (tocarRemate, arriba). Solo el último golpe de la figura: un
        // remate en cada golpe es un tic, y lo que remata es el final de la frase.
        const remate = remateDelGolpe(figura, paso, dur, familia, enElShoutFinal);
        if (remate) for (let k = primeraVozDelGolpe; k < notas.length; k += 1) notas[k].remate = remate;
      }
    }
    // Respondiendo, un compás sin hueco es silencio a propósito: ceder dejaría a ClipNotes doblar al gancho (soul).
    if (!notas.length && compasesQueDebianSonar > 0 && !respuesta) {
      if (typeof traceComposition === 'function') traceComposition({ generator: 'SeccionDeMetales', role: 'metales-sin-notas-cede' });
      return false;
    }
    if (!notas.length) {
      midiClip.notes = [];
      midiClip.length = compases * spb;
      midiClip.modifiedAt = Date.now();
      if (typeof traceComposition === 'function') traceComposition({ generator: 'SeccionDeMetales', role: 'metales-callan' });
      return true;
    }
    midiClip.notes = notas;
    midiClip.length = compases * spb;
    if (respuesta) window.MetalesQueResponden.sellarComoDerivado(midiClip, respuesta);
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') {
      window.normalizeMidiClipNotePositionsInClip(midiClip);
    }
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') traceComposition({ generator: 'SeccionDeMetales', role: (respuesta ? 'respuesta:' : 'metales:') + familia });
    return true;
  }

  window.SeccionDeMetales = { generar: generarSeccionDeMetales, tocarRemate, remates: () => ({ ...contadorDeRemates }), FIGURAS, EMISION_MS };
  window.generarSeccionDeMetales = generarSeccionDeMetales;
})();
