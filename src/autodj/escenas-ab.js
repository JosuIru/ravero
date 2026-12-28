/**
 * ESCENAS A/B — el arpegio y el stab se turnan por bloques de 8 compases en los hipnóticos. (2026-07-23)
 * ================================================================================================
 * Auditoría 07-23 «psytrance bucle denso sin escenas»: muchas capas ruedan a la vez SIN alternancia.
 * Escena por bloques de 8 compases: el ARP habla en el bloque A, el STAB en el B (tensión→retirada→vuelta).
 * Solo cuando existen AMBOS en el arrangement (si falta uno, no se silencia media textura), y nunca en
 * peak/drop (el clímax es tutti).
 *
 * DOS DUEÑOS DE QUIÉN SUENA (2026-10-13, S3 de PLAN-SANEAR): la paridad de bloques de 8 es absoluta y no mira
 * la forma; el plan de capas (y la partitura del club) ya decide qué capa suena en cada sección. En trance
 * vacía 83 clips por canción ya compuestos (TranceArp 36, AcompAcoplado 47). Techno y minimal no lo notan: no
 * llevan arp. Sale del enrutador el mismo día (refresh-managed-clip-midi pasaba su tope de tamaño).
 *
 * EN TRANCE EL ARP RUEDA SIEMPRE (2026-10-15, usuario: «hazlas 3»). Medido con el arnés (3 canciones): en groove y
 * build el arp y el stab nunca sonaban juntos, y el arp —el hilo hipnótico que el plan de capas declara desde el
 * primer compás— desaparecía la mitad del tiempo, 8 compases de cada 16. En trance el arpegio es el motor y no se
 * calla: lo que entra y sale es el stab, por encima. Así que en trance solo descansa el stab (en los bloques A); el
 * resto de hipnóticos sigue con la alternancia que el oído aprobó el 10-13. Knob: window.ARP_RUEDA_EN_TRANCE = false.
 *
 *   window.EscenasAB.aplicar(clip) — filtra en sitio las notas del clip MIDI del arp o del stab.
 *
 * Knob para el A/B de oído: window.ESCENAS_AB = false.
 */
(function () {
  'use strict';

  const GENEROS_CON_ESCENAS = /^(psytrance|goa|techno|minimal|techhouse|acid|trance)$/;
  const PISTAS_QUE_SE_TURNAN = /^(arp|stab|synth_stab)$/;

  // El primer compás de la sección que contiene a `compas` (mismo criterio que PeriodoDelSolista: la fase macro).
  function inicioDeLaSeccion(compas, fase) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function' || !fase) return 0;
    let inicio = compas;
    while (inicio > 0 && compas - inicio < 128 && (window.getAutoComposerPhaseAtBar(inicio - 1)?.key || '') === fase) inicio -= 1;
    return inicio;
  }

  // ── LA SUBIDA CRECE FRASE A FRASE Y EL DROP TRAE EL GANCHO (2026-10-24, motor de club, capas por sección) ──────────
  // Medido con el arnés (house, techhouse, trance y psy ×2): dentro de una sección el conjunto de capas no cambiaba, y el
  // build ya sonaba con TODO lo del drop (trance: pad+arp+instrument+lead+stab en el build de 32 y en el drop). El drop no
  // traía ninguna capa: solo batería y filtro. Un DJ arma la subida: en cada frase de 8 entra algo, en el orden en que se
  // monta un tema (colchón, rueda, pluck, stab), y el gancho se guarda para el 1 del drop. En psy/goa/acid el lead ácido es
  // continuo (está desde la intro y no se toca): ahí lo que se guarda es el stab. Las pistas que no están en el orden no se
  // tocan, y las que el plan de capas ya veta en el build no cuentan. Knob: SUBIDA_POR_FRASES.
  // La familia del motor de club (PLAN-PARTITURA-VERTICAL §2.1), en UN sitio: la usan también la siembra del arreglo.
  // Techno, minimal, hard techno e industrial se quedan fuera a propósito: su arreglo lo lleva ProcesoDeTechno. Gemela de
  // GENEROS_QUE_ARRANCAN_CON_EL_PULSO (schedule-note.js) MÁS edm, a propósito: aquella decide el arranque de la intro y
  // edm tiene la suya.
  const GENEROS_DE_LA_SUBIDA = /^(house|deephouse|techhouse|trance|edm|acid|psytrance|goa)$/;
  const esGeneroDelMotorDeClub = (genero) => GENEROS_DE_LA_SUBIDA.test(String(genero || '').toLowerCase());
  const ORDEN_DE_LA_SUBIDA = {
    house: { orden: ['pad', 'chords', 'instrument', 'arp', 'synth_stab'], gancho: 'lead' },
    trance: { orden: ['pad', 'arp', 'instrument', 'synth_stab'], gancho: 'lead' },
    psytrance: { orden: ['lead', 'pad', 'instrument', 'arp'], gancho: 'synth_stab' },
  };
  const FAMILIA_DE_LA_SUBIDA = { deephouse: 'house', techhouse: 'house', edm: 'trance', acid: 'psytrance', goa: 'psytrance', minimal: 'techno' };
  const FASES_DE_SUBIDA = /^(build|buildup|rise|subida)$/;

  function finDeLaSeccion(compas, fase) {
    let fin = compas + 1;
    while (fin - compas < 128 && (window.getAutoComposerPhaseAtBar(fin)?.key || '') === fase) fin += 1;
    return fin;
  }

  // ¿Suena `pista` en el compás absoluto `compas`, que cae en una subida? null = la subida no la gobierna.
  function suenaEnLaSubida(genero, pista, compas, fase) {
    const receta = ORDEN_DE_LA_SUBIDA[FAMILIA_DE_LA_SUBIDA[genero] || genero];
    if (!receta) return null;
    if (pista === receta.gancho) return false;
    if (!receta.orden.includes(pista)) return null;
    const existentes = new Set((window.arrangementState?.tracks || []).map((t) => String(t?.id || '').toLowerCase()));
    const presentes = receta.orden.filter((capa) => existentes.has(capa)
      && !(typeof window.sectionLayerPlanSaysRest === 'function' && window.sectionLayerPlanSaysRest(genero, fase, capa)));
    if (!presentes.includes(pista)) return null;
    const inicio = inicioDeLaSeccion(compas, fase);
    const frases = Math.max(1, Math.ceil((finDeLaSeccion(compas, fase) - inicio) / 8));
    const frase = Math.min(frases - 1, Math.floor((compas - inicio) / 8));
    // Empieza con la mitad de las capas y suma hasta todas en la última frase: de cinco capas en el groove a UNA en la
    // primera frase del build era un vaciado de break, no una subida (trance: compases desnudos 9 → 17).
    const cupo = Math.max(1, Math.ceil(presentes.length * (0.5 + 0.5 * (frase + 1) / frases)));
    return presentes.indexOf(pista) < cupo;
  }

  function aplicarSubida(clip, clipMidi, genero, pista) {
    if (window.SUBIDA_POR_FRASES === false || !GENEROS_DE_LA_SUBIDA.test(genero)
        || typeof window.getAutoComposerPhaseAtBar !== 'function') return;
    const pasosPorCompas = window.STEPS || 16;
    const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const suenaPorCompas = new Map();   // una consulta de la forma por compás, no por nota
    clipMidi.notes = clipMidi.notes.filter((nota) => {
      const compas = compasDeInicio + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
      if (!suenaPorCompas.has(compas)) {
        const fase = String(window.getAutoComposerPhaseAtBar(compas)?.key || '');
        suenaPorCompas.set(compas, !FASES_DE_SUBIDA.test(fase.toLowerCase()) || suenaEnLaSubida(genero, pista, compas, fase) !== false);
      }
      return suenaPorCompas.get(compas);
    });
  }

  function aplicar(clip) {
    try {
      const clipDeLaSubida = clip && clip.midiClipId && typeof getMidiClip === 'function' ? getMidiClip(clip.midiClipId) : null;
      // El solo prestado (el del oyente o el del pasaje instrumental) no es una capa del break ni de la subida: no se le quita.
      if (clipDeLaSubida && !clipDeLaSubida.__soloPrestado && Array.isArray(clipDeLaSubida.notes) && clipDeLaSubida.notes.length) {
        const notasAntesDeLaSubida = clipDeLaSubida.notes.length;
        aplicarSubida(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        window.BarajaDeBreaks?.aplicarBreakDeClub?.(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        // La subida de los duros: sus capas entran y salen por frases y la carta del build puede vaciarla (baraja-de-builds.js).
        window.BarajaDeBuilds?.aplicarAlClip?.(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        // La subida de jungle y de breakbeat: el sub o las voces se van y el drop los devuelve (jungle-por-cara.js).
        window.JunglePorCara?.aplicarSubidaAlClip?.(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        // La vuelta de blues en la que la banda baja o hace stop-time (vuelta-que-baja.js).
        window.VueltaQueBaja?.aplicarAlClip?.(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        // Los cuatros del batería en el último coro del solo de jazz: la banda calla (combo-solo-turns.js).
        window.ComboSoloTurns?.aplicarAlClip?.(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        // El rato sin bajo de algunas canciones, pegado al cambio de sección (bajista-de-la-cancion.js).
        window.BajistaDeLaCancion?.aplicarAlClip?.(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        // Quién abre la canción: en la intro, las capas que todavía no han entrado (quien-abre.js).
        window.QuienAbre?.aplicarAlClip?.(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        // Las voces que asoman a mitad de la intro y del parón largo de techno (voces-que-asoman.js).
        window.VocesQueAsoman?.aplicarAlClip?.(clip, clipDeLaSubida, String(window.state?.autoComposerGenre || '').toLowerCase(), String(clip.trackId || '').toLowerCase());
        if (clipDeLaSubida.notes.length !== notasAntesDeLaSubida) clipDeLaSubida.modifiedAt = Date.now();
      }
      const generoEscena = String(window.state?.autoComposerGenre || '').toLowerCase();
      if (!clip || window.ESCENAS_AB === false || !GENEROS_CON_ESCENAS.test(generoEscena)
          || !PISTAS_QUE_SE_TURNAN.test(String(clip.trackId || '').toLowerCase())) return;
      const tracksEscena = (window.arrangementState?.tracks || []).map((pista) => String(pista?.id || '').toLowerCase());
      const hayArp = tracksEscena.some((pista) => /^arp/.test(pista));
      const hayStab = tracksEscena.some((pista) => /stab/.test(pista));
      if (!hayArp || !hayStab) return;
      const clipMidi = clip.midiClipId && typeof getMidiClip === 'function' ? getMidiClip(clip.midiClipId) : null;
      if (!clipMidi || !Array.isArray(clipMidi.notes) || !clipMidi.notes.length) return;
      const pasosPorCompas = window.STEPS || 16;
      const compasDeInicio = Math.max(0, Math.round(Number(clip.startBar) || 0));
      const esArp = /^arp/.test(String(clip.trackId || '').toLowerCase());
      if (esArp && generoEscena === 'trance' && window.ARP_RUEDA_EN_TRANCE !== false) return;
      const notasAntes = clipMidi.notes.length;
      clipMidi.notes = clipMidi.notes.filter((nota) => {
        const compasAbsoluto = compasDeInicio + Math.floor((Number(nota.startStep) || 0) / pasosPorCompas);
        const fase = (typeof window.getAutoComposerPhaseAtBar === 'function')
          ? (window.getAutoComposerPhaseAtBar(compasAbsoluto)?.key || '') : '';
        if (/^(peak|drop)$/.test(fase)) return true;          // clímax = tutti
        // LA SUSTRACCIÓN LA PLANIFICA LA SECCIÓN (2026-10-24, motor de club C3). La paridad de bloques de 8 contaba desde
        // el compás 0 de la canción y no miraba la forma: un arp o un stab podía entrar o salir a mitad de sección, y en
        // la subida al drop una de las dos capas se callaba justo cuando la música tiene que crecer. Ahora el bloque se
        // cuenta desde el INICIO de la sección (la escena cambia donde cambia la música, en múltiplos de 8 desde ahí) y en
        // el build suenan las dos: la tensión se hace sumando hacia el drop, no turnando. Knob: SUSTRACCION_POR_SECCION.
        const porSeccion = window.SUSTRACCION_POR_SECCION !== false;
        if (porSeccion && /^(build|buildup|rise|subida)$/.test(fase)) return true;
        const bloqueA = Math.floor((porSeccion ? compasAbsoluto - inicioDeLaSeccion(compasAbsoluto, fase) : compasAbsoluto) / 8) % 2 === 0;
        return esArp ? bloqueA : !bloqueA;                     // A habla el arp, B el stab
      });
      if (clipMidi.notes.length === notasAntes) return;
      clipMidi.modifiedAt = Date.now();
      if (clipMidi.notes.length === 0
          && window.AutoDJCompositionTrace
          && typeof window.AutoDJCompositionTrace.writeTrace === "function") {
        window.AutoDJCompositionTrace.writeTrace(clip, clipMidi, {
          source: "refresh-managed-clip-midi",
          generator: "ElectronicSceneGate",
          role: "scene-rest",
          genre: generoEscena,
          section: window.state?.autoComposerMacroPhase || "",
          chordRootMidi: Number(window.state?.autoComposerPhraseRoot) || null,
          scale: window.state?.autoComposerScale || "",
          meta: esArp ? "arp-descansa-en-bloque-b" : "stab-descansa-en-bloque-a",
        });
      }
    } catch (error) { window.RedDeFallos?.avisar(error, 'escenas A/B'); }   // nunca rompen la generación
  }

  // inicioDeLaSeccion también lo usa la siembra del arreglo (ensure-arrangement-seed: el hueco de club al final de frase).
  // familiaDe la usa también la baraja de breaks (baraja-de-breaks.js): una sola tabla de familias del club.
  window.EscenasAB = { aplicar, inicioDeLaSeccion, esGeneroDelMotorDeClub, familiaDe: (genero) => FAMILIA_DE_LA_SUBIDA[genero] };
})();
