/**
 * ENSEMBLE LISTENING — el acompañamiento ESCUCHA al solista
 * ============================================================================
 * Oído 07-23: "no parecen una banda que se escuchan unos a otros, sino que cada uno toca por
 * su cuenta y luego lo juntan". Diagnóstico: cada generador (lead, keys, rítmica, pad) compone
 * su clip SIN saber qué hacen los demás. Una banda real hace COMPING: cuando el solista habla,
 * el acompañamiento deja hueco (baja, simplifica); cuando el solista calla, da un paso al
 * frente y rellena. Esa interacción es lo que suena a "conjunto".
 *
 * Mecanismo: envuelve window.refreshAutoDjManagedClipMidi — cuando se (re)genera un clip de
 * ACOMPAÑAMIENTO, lee el clip del LEAD que cubre los mismos compases y ajusta velocities:
 *   - Compás donde el lead está DENSO (≥4 onsets): las notas del acompañamiento que COINCIDEN
 *     con un onset del lead bajan (×0.78) → deja hueco al solista ("no le pises la frase").
 *   - Compás donde el lead CALLA (0 notas): el acompañamiento sube (×1.12) → da un paso al
 *     frente (el relleno natural del comping).
 * Se aplica EN LA GENERACIÓN (idempotente: cada regeneración parte de notas frescas). No toca
 * las notas del lead ni del bajo/batería (fundamento).
 */
(function () {
  "use strict";

  const PISTAS_ACOMPANAMIENTO = new Set([
    "keys", "chords", "pad", "synth_pad", "guitar_rhythm", "guitar_rhythm2",
    "strings", "stab", "synth_stab",
  ]);
  const PISTAS_LEAD = ["lead", "guitar_lead", "melody"];

  function clipDeLeadEnCompases(startBar) {
    if (typeof window.getClipsForTrack !== "function") return null;
    for (const trackLead of PISTAS_LEAD) {
      const clips = window.getClipsForTrack(trackLead) || [];
      const lc = clips.find((c) => Math.round(Number(c.startBar) || 0) === Math.round(startBar));
      if (lc && lc.midiClipId) return lc;
    }
    return null;
  }

  // ── QUE SE NOTE CUÁNDO ENTRA ALGUIEN (2026-08-31, frente B3 del plan artístico) ────────
  // Oído: "les falta intención de ir todos a lo mismo, reventar cuando corresponde… y
  // terminar de decir lo que quieren". Una banda no reaparece de puntillas: cuando una voz
  // vuelve tras haber callado, ENTRA — y ese acento es la mitad de la dramaturgia. Aquí las
  // capas volvían con la misma dinámica con la que se habían ido, así que las idas y venidas
  // del plan de secciones no se oían como gesto: solo desaparecía y reaparecía material.
  //
  // Se mide sobre el ARREGLO, no sobre la tabla: si la pista lleva >= 2 compases sin un solo
  // clip antes de este, es una reentrada. Así vale para cualquier motivo por el que se haya
  // callado —plan de secciones, break, un hueco del propio arreglo— y no solo para los `off`
  // declarados.
  //
  // Solo se toca el PRIMER compás del clip: el acento es la entrada, no un cambio de nivel
  // sostenido. Y solo hacia arriba, con tope 126, para no pelearse con el gobierno de mezcla.
  const COMPASES_DE_SILENCIO_PARA_REENTRADA = 2;
  function realzarReentrada(clip, midiClip, pasosPorCompas) {
    if (typeof window.getClipsForTrack !== "function") return;
    const inicio = Math.round(Number(clip.startBar) || 0);
    // El primer clip de todos no es una reentrada: es el principio.
    if (inicio <= 0) return;
    let previos = [];
    try { previos = window.getClipsForTrack(clip.trackId) || []; } catch (e) { return; }
    let finAnterior = -1;
    let habiaAlguno = false;
    for (const otro of previos) {
      if (!otro || otro === clip) continue;
      const desde = Math.round(Number(otro.startBar) || 0);
      if (desde >= inicio) continue;
      habiaAlguno = true;
      const hasta = desde + Math.max(1, Math.round(Number(otro.lengthBars) || 1));
      if (hasta > finAnterior) finAnterior = hasta;
    }
    // Sin clips anteriores no se puede saber si estuvo callada o si es su estreno: no se toca.
    if (!habiaAlguno || finAnterior < 0) return;
    if (inicio - finAnterior < COMPASES_DE_SILENCIO_PARA_REENTRADA) return;
    // Y LA ENTRADA PESA SEGÚN EL MOMENTO (2026-08-31). Volver en mitad de un verso no es
    // lo mismo que volver al drop: con un realce fijo, las dos entradas sonaban igual de
    // importantes y eso aplana la forma. Escala con la tensión del compás en que se entra
    // (EmotionDirector, la misma autoridad que ya usan la respiración y el remate): 1,12 en
    // reposo → 1,26 en clímax. Sin director, el 1,18 de siempre.
    let realce = 1.18;
    try {
      if (window.EmotionDirector && typeof window.EmotionDirector.atBar === "function") {
        const t = Number(window.EmotionDirector.atBar(inicio)?.tension);
        if (Number.isFinite(t)) realce = 1.12 + Math.max(0, Math.min(1, t)) * 0.14;
      }
    } catch (e) { realce = 1.18; }
    for (const nota of midiClip.notes) {
      const paso = Math.round(Number(nota.startStep) || 0);
      if (paso >= pasosPorCompas) continue;   // solo el primer compás: la entrada
      nota.velocity = window.AcabadoFraseoYDinamica?.multiplicarLaFuerza   // el solista, con la rodilla del techo (12-18)
        ? window.AcabadoFraseoYDinamica.multiplicarLaFuerza(Number(nota.velocity) || 80, realce, clip.trackId, 1, 126)
        : Math.min(126, Math.round((Number(nota.velocity) || 80) * realce));
    }
  }

  // Percusión y graves fuera del realce de reentrada: el bombo no "vuelve", y el bajo tiene
  // su propio gobierno de dinámica.
  const FUERA_DE_REENTRADA = /^(kick|snare|hihat|clap|tom|ride|crash|perc|drums|bass|808)/;

  function aplicarEscucha(clip) {
    // RESPETO AL TEMA (2026-09-07): el clip sellado por el motor de tema (exposición, retorno
    // literal…) no se toca — mismo trato que ThemeReprise. Ver __songThemeProtegido en song-theme.js.
    { const __mcTema = (window.midiClips && clip && clip.midiClipId) ? window.midiClips[clip.midiClipId] : null;
      if (__mcTema && __mcTema.__songThemeProtegido) return; }
    const trackId = String(clip.trackId || "").toLowerCase();
    const getMc = window.getMidiClip || (() => null);
    const midiClip = clip.midiClipId ? getMc(clip.midiClipId) : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;

    // LA REENTRADA VA ANTES DEL FILTRO DE ACOMPAÑAMIENTO, y a propósito: cuando el LEAD
    // vuelve tras un break es la entrada que más se tiene que oír de todas. Si se colocara
    // debajo del `return` de abajo, la capa solista —justo la que lleva el gesto— se
    // quedaría fuera.
    if (!FUERA_DE_REENTRADA.test(trackId)) {
      try { realzarReentrada(clip, midiClip, window.STEPS || 16); } catch (e) { window.RedDeFallos?.avisar(e, 'realzarReentrada'); }
    }

    if (!PISTAS_ACOMPANAMIENTO.has(trackId)) return;

    const startBar = Math.round(Number(clip.startBar) || 0);
    const leadClip = clipDeLeadEnCompases(startBar);
    const leadMc = leadClip ? getMc(leadClip.midiClipId) : null;
    const leadNotes = (leadMc && Array.isArray(leadMc.notes)) ? leadMc.notes : [];
    // SIN SOLISTA NO HAY A QUIÉN ESCUCHAR (2026-08-03). Esta capa existe para que el
    // acompañamiento se aparte cuando el solista habla y dé un paso al frente cuando calla.
    // Sin clip de lead, `densidadLead` valía 0 en TODOS los compases y se disparaba la rama
    // "el solista calla" sobre cada nota: un +12 % plano y permanente, que es lo contrario
    // del comping. Medido sobre 3.651 clips de acompañamiento reales: el 39,9 % no tenía
    // ningún clip de lead alineado, y once géneros estaban al 100 % (acid, ambient, chillout,
    // gabber, industrial, jungle, lofi, minimal, reggae, ska, techno). En reggae y ska eso
    // era el skank y el bubble empujando siempre, sin nadie delante.
    // Lo que escuchó, apuntado en el clip: si el lead llega después (o cambia), avisarALosQueEscuchan lo regenera.
    midiClip.__leadQueEscucho = huellaDelLead(leadNotes);
    if (!leadNotes.length) return;
    const SPB = window.STEPS || 16;

    // Actividad del lead: onsets por step, densidad por compás y ACENTOS DE FRASE (los golpes
    // fuertes del solista en downbeats — los arranques de frase donde la banda "va a una").
    const onsetsLead = new Set();
    const notasPorCompas = {};
    let velMaxLead = 0;
    for (const n of leadNotes) velMaxLead = Math.max(velMaxLead, Number(n.velocity) || 0);
    const acentosLead = new Set();
    for (const n of leadNotes) {
      const s = Math.round(Number(n.startStep) || 0);
      onsetsLead.add(s);
      const compas = Math.floor(s / SPB);
      notasPorCompas[compas] = (notasPorCompas[compas] || 0) + 1;
      // Arranque de frase = onset en downbeat (step%4===0) con velocity casi máxima del lead.
      if (s % 4 === 0 && velMaxLead > 0 && (Number(n.velocity) || 0) >= velMaxLead * 0.85) acentosLead.add(s);
    }

    const acentoOn = true;
    for (const nota of midiClip.notes) {
      const s = Math.round(Number(nota.startStep) || 0);
      const compas = Math.floor(s / SPB);
      const densidadLead = notasPorCompas[compas] || 0;
      if (acentoOn && acentosLead.has(s)) {
        // GOLPE CONJUNTO: el acompañamiento acentúa el arranque de frase del solista → la banda
        // "va a una" en los puntos estructurales (lo que más suena a conjunto). Prioridad sobre
        // el hueco: un downbeat fuerte del lead NO es una carrera que tapar, es un golpe común.
        nota.velocity = Math.min(124, Math.round((Number(nota.velocity) || 80) * 1.10));
      } else if (densidadLead === 0) {
        // El solista calla en este compás → el acompañamiento da un paso al frente.
        nota.velocity = Math.min(122, Math.round((Number(nota.velocity) || 80) * 1.12));
      } else if (densidadLead >= 4 && onsetsLead.has(s)) {
        // El solista está denso Y esta nota coincide con su ataque → dejar hueco.
        nota.velocity = Math.max(18, Math.round((Number(nota.velocity) || 80) * 0.78));
      }
    }

    // ── ACLARAR LA TEXTURA: el comping quita NOTAS, no solo volumen ──────────────
    // Un acompañante de verdad, cuando el solista se arranca, no toca igual de flojo: toca
    // MENOS. Bajar la velocity (arriba) aclara la mezcla pero deja la misma reja de ataques,
    // y esa reja llena es lo que suena a "pista de acompañamiento" en vez de a músico. Aquí
    // se retiran ataques del acompañamiento en los compases donde el solista está DENSO.
    // Reglas de prudencia, para que aclare sin vaciar:
    //   · Solo con lead MUY denso (≥6 onsets en el compás): un lead normal no pide silencio.
    //   · Solo notas que CHOCAN con un ataque del solista, y de esas, una de cada dos.
    //   · Nunca el "1" ni los downbeats de tiempo (step%4===0): son el armazón del compás;
    //     quitarlos no aclara, desdibuja dónde está el pulso.
    //   · Nunca por debajo de 2 notas por compás — un acompañamiento no desaparece.
    // Knob: window.ENSEMBLE_THIN = false lo apaga (deja el comportamiento de solo velocity).
    // EL RIFF NO SE ACLARA (2026-11-06, F5): la decisión del usuario de no ralear el riff de la canción ni los ostinatos de
    // idioma (el director de frase, 11-05) no llegaba aquí, y el chug de la rítmica perdía notas donde el solista corre
    // (rock 237, metal 62 por canción), mientras el bajo seguía el riff entero. Se aparta del solista en dinámica, arriba.
    const esFiguraQueNoSeAclara = Boolean(window.AcabadoSaneoYRegistro?.figuraQueNoSeRalea?.(clip, midiClip));
    if (window.ENSEMBLE_THIN !== false && !esFiguraQueNoSeAclara) {
      const notasPorCompasAcomp = {};
      for (const nota of midiClip.notes) {
        const compas = Math.floor(Math.round(Number(nota.startStep) || 0) / SPB);
        notasPorCompasAcomp[compas] = (notasPorCompasAcomp[compas] || 0) + 1;
      }
      const restantesPorCompas = { ...notasPorCompasAcomp };
      let coincidencia = 0;
      const supervivientes = [];
      for (const nota of midiClip.notes) {
        const s = Math.round(Number(nota.startStep) || 0);
        const compas = Math.floor(s / SPB);
        const chocaConSolista = (notasPorCompas[compas] || 0) >= 6 && onsetsLead.has(s);
        if (chocaConSolista && s % 4 !== 0) {
          coincidencia += 1;
          if (coincidencia % 2 === 1 && restantesPorCompas[compas] > 2) {
            restantesPorCompas[compas] -= 1;
            continue;   // esta nota no se toca: el hueco es para el solista
          }
        }
        supervivientes.push(nota);
      }
      // splice y no reasignación: el array de notas puede estar referenciado por el índice de
      // clips y por el piano roll; cambiar el objeto los dejaría apuntando al array viejo.
      if (supervivientes.length !== midiClip.notes.length) {
        midiClip.notes.splice(0, midiClip.notes.length, ...supervivientes);
      }
    }

    // ── RESPIRACIÓN COLECTIVA EN LA CADENCIA (2026-08-31, frente B1 del plan) ───────────
    // Ya había respiración de frase, pero es POR INSTRUMENTO: cada voz calla según su
    // fisiología (un arco se levanta, un supersaw no se cansa). Eso hace que cada uno
    // respire por su lado — y el usuario pide lo contrario: "intención de ir todos a lo
    // mismo… y terminar de decir lo que quieren sin cambiar de tema antes".
    //   Lo que falta es el hueco COLECTIVO: el silencio en el que la banda entera se calla
    // a la vez al cerrar la frase. Es lo que separa una idea de la siguiente y hace que la
    // siguiente entre como algo nuevo (y ahora, además, con el acento de reentrada).
    //
    // Se aplica SOLO en el compás de cadencia (el 4º de cada frase), SOLO al acompañamiento
    // —el solista tiene que poder cerrar su frase, callarlo sería cortarle la palabra— y
    // SOLO en una de cada dos frases: un hueco que ocurre siempre deja de ser un gesto y se
    // convierte en un patrón. La alternancia es determinista (número de frase), no un dado,
    // así que la misma canción respira siempre igual.
    const PASOS_DE_HUECO_COLECTIVO = 4;   // el último tiempo del compás
    if (typeof window.getSharedPhraseArc === "function") {
      try {
        const compasAbs = Math.round(Number(clip.startBar) || 0);
        const arco = window.getSharedPhraseArc(compasAbs);
        const numeroDeFrase = Math.floor(compasAbs / (arco && arco.phraseBars ? arco.phraseBars : 4));
        // EL HUECO OCURRE PORQUE LA TENSIÓN BAJÓ, NO PORQUE TOQUE CADENCIA (2026-08-31).
        // Tal como se escribió esta mañana, la respiración caía en la cadencia de una de cada
        // dos frases y punto: un gesto correcto, pero DESACOPLADO de lo que hace la canción.
        // En pleno clímax la banda no se calla a media frase — sigue empujando.
        //   `EmotionDirector.atBar()` ya publica la tensión por compás (0 reposo → 1 clímax) y
        // su cabecera pide justo esto: "las capas que quieran respirar CON la canción consultan
        // aquí en vez de re-derivar fases". Encima ANTICIPA (rampa hacia la fase siguiente desde
        // el 70 % del tramo), así que el hueco desaparece ANTES de llegar al pico, no justo al
        // entrar. Sin director disponible se conserva el comportamiento de esta mañana.
        let tensionAqui = null;
        try {
          if (window.EmotionDirector && typeof window.EmotionDirector.atBar === "function") {
            const t = Number(window.EmotionDirector.atBar(compasAbs)?.tension);
            if (Number.isFinite(t)) tensionAqui = t;
          }
        } catch (e) { tensionAqui = null; }
        const TENSION_QUE_NO_RESPIRA = 0.72;
        const dejaRespirar = tensionAqui === null || tensionAqui < TENSION_QUE_NO_RESPIRA;
        if (dejaRespirar && arco && arco.role === "cadence" && (numeroDeFrase % 2) === 1) {
          const desde = SPB - PASOS_DE_HUECO_COLECTIVO;
          const supervivientes = midiClip.notes.filter((nota) => {
            const paso = Math.round(Number(nota.startStep) || 0) % SPB;
            return paso < desde;
          });
          // Nunca se vacía el compás entero: si el hueco se llevaría TODO lo que suena, se
          // deja como estaba. Un acompañamiento mudo no es una respiración, es un fallo.
          if (supervivientes.length && supervivientes.length !== midiClip.notes.length) {
            midiClip.notes.splice(0, midiClip.notes.length, ...supervivientes);
          }
        }
      } catch (e) { window.RedDeFallos?.avisar(e, "la respiración nunca puede tumbar la escritura del clip"); }
    }

    // ── REMATE COLECTIVO EN EL CLÍMAX ────────────────────────────────────────────
    // Lo que hace que un estribillo/drop "pegue" es que TODA la banda cae junta en el "1"
    // (el downbeat de cada compás), no solo en los arranques de frase del solista. Es un gesto
    // de CONJUNTO distinto al acento de frase (ese sigue al lead; este sigue la REJILLA). Solo en
    // secciones de clímax, para que verso vs estribillo se noten como dinámicas diferentes.
    const seccion = String(
      (window.state && (window.state.autoComposerBandSection || window.state.autoComposerMacroPhase)) || ""
    ).toLowerCase();
    const esClimax = /(chorus|estribillo|drop|peak|solo|final|lift|climax|clímax)/.test(seccion);
    if (esClimax) {
      for (const nota of midiClip.notes) {
        const s = Math.round(Number(nota.startStep) || 0);
        if (s % SPB === 0) {
          // El golpe del "1": la banda aterriza a una. Antes era un 1.08 FIJO para toda la
          // sección — o sea, el mismo remate en el primer compás del estribillo que en el
          // último, cuando la música ya no está en el mismo sitio. Ahora escala con la tensión
          // del compás (EmotionDirector), que sube dentro de la propia sección y anticipa la
          // siguiente: el remate CRECE con la canción en vez de ser un sello estampado.
          // Sin director, el 1.08 de siempre.
          let empuje = 1.08;
          try {
            if (window.EmotionDirector && typeof window.EmotionDirector.atBar === "function") {
              const compasNota = Math.round(Number(clip.startBar) || 0) + Math.floor(s / SPB);
              const t = Number(window.EmotionDirector.atBar(compasNota)?.tension);
              // 1.05 en reposo → 1.16 en clímax. Sigue siendo suave: encima de esto ya actúan
              // el acento de frase y el realce emocional, y los tres se acumulan.
              if (Number.isFinite(t)) empuje = 1.05 + Math.max(0, Math.min(1, t)) * 0.11;
            }
          } catch (e) { empuje = 1.08; }
          nota.velocity = Math.min(126, Math.round((Number(nota.velocity) || 80) * empuje));
        }
      }
    }
  }

  function huellaDelLead(notas) {
    return (notas || []).map((nota) => Math.round(Number(nota.startStep) || 0) + ':' + Math.round(Number(nota.pitch) || 0)).sort().join(',');
  }

  // ── EL SOLISTA AVISA A QUIEN LO ESCUCHA (2026-11-06, PLAN-PARTITURA-VERTICAL F5) ─────────────────────────────────
  // Medido (sonda de escucha, 1 × 64): el 40-59 % de los clips de acompañamiento de pop, soul, funk y country se escribían
  // ANTES que el lead de sus compases, así que no lo escuchaban: ni hueco para su frase ni golpe conjunto en su arranque.
  // (Nunca escuchaban una versión vieja: solo llegaban antes.) Mismo remedio que el riff con sus dependientes: al
  // escribirse el lead, se regenera el acompañamiento de su mismo compás de inicio que escuchó otra cosa o nada. Solo ese:
  // el que ya lo escuchó no se toca. La bandera corta la reentrada. Coste medido: +3-5 % de regeneraciones por canción.
  let avisando = false;
  function avisarALosQueEscuchan(clipDelLead) {
    if (avisando || !clipDelLead) return;
    if (!PISTAS_LEAD.includes(String(clipDelLead.trackId || '').toLowerCase())) return;
    if (typeof window.getClipsForTrack !== 'function' || typeof window.refreshAutoDjManagedClipMidi !== 'function') return;
    const midiDelLead = clipDelLead.midiClipId && window.midiClips ? window.midiClips[clipDelLead.midiClipId] : null;
    if (!midiDelLead || !Array.isArray(midiDelLead.notes) || !midiDelLead.notes.length) return;
    // El acompañamiento escucha al primer lead que encuentre en su compás de inicio (clipDeLeadEnCompases): si ese no es
    // este clip, avisar no cambiaría lo que oye.
    const inicio = Math.round(Number(clipDelLead.startBar) || 0);
    const elQueEscucharian = clipDeLeadEnCompases(inicio);
    if (!elQueEscucharian || elQueEscucharian.midiClipId !== clipDelLead.midiClipId) return;
    const huella = huellaDelLead(midiDelLead.notes);
    avisando = true;
    try {
      // Y A QUIEN LO DOBLA (2026-11-06): la flauta celta que dobla la tonada (CeltaUnison) apunta en __leadQueDobla lo que
      // copió; si no es este lead, se regenera. Sin marca (otra flauta, otro género), no se toca.
      for (const pista of [...PISTAS_ACOMPANAMIENTO, 'flute']) {
        for (const clip of window.getClipsForTrack(pista) || []) {
          if (Math.round(Number(clip.startBar) || 0) !== inicio || !clip.midiClipId) continue;
          if (typeof window.esClipReescribiblePorElMotor === 'function' && !window.esClipReescribiblePorElMotor(clip)) continue;
          const midi = window.midiClips ? window.midiClips[clip.midiClipId] : null;
          if (!midi || midi.__songThemeProtegido) continue;
          const loQueOyo = pista === 'flute' ? midi.__leadQueDobla : midi.__leadQueEscucho;
          if (typeof loQueOyo !== 'string' || loQueOyo === huella) continue;
          contadores.avisos += 1;
          try { window.refreshAutoDjManagedClipMidi(clip); } catch (error) { window.RedDeFallos?.avisar(error, 'EnsembleListening.avisarALosQueEscuchan'); }
        }
      }
    } finally { avisando = false; }
  }
  // PARA LA VARA (lector escucha-del-solista, 2026-11-06): ¿este clip de acompañamiento escuchó al lead que suena AHORA en
  // su compás de inicio? 'definitivo' · 'sin-lead-entonces' (se escribió antes que el lead) · 'otra-version' · null (no
  // escucha: no es acompañamiento, o no hay lead en su compás). Lee lo que apuntó aplicarEscucha; no cambia nada.
  function estadoDeLaEscucha(midiClip, pista, compasDeInicio) {
    if (!midiClip || !PISTAS_ACOMPANAMIENTO.has(String(pista || '').toLowerCase())) return null;
    const clipDelLead = clipDeLeadEnCompases(Math.round(Number(compasDeInicio) || 0));
    const midiDelLead = clipDelLead && window.midiClips ? window.midiClips[clipDelLead.midiClipId] : null;
    if (!midiDelLead || !Array.isArray(midiDelLead.notes) || !midiDelLead.notes.length) return null;
    if (typeof midiClip.__leadQueEscucho !== 'string') return null;
    if (!midiClip.__leadQueEscucho) return 'sin-lead-entonces';
    return midiClip.__leadQueEscucho === huellaDelLead(midiDelLead.notes) ? 'definitivo' : 'otra-version';
  }
  const contadores = { avisos: 0 };
  function stats() { return Object.assign({}, contadores); }

  // El dueño del símbolo (refresh-managed-clip-midi.js) INVOCA aplicarEscucha en su export
  // tras cada (re)generación — este módulo solo aporta la lógica (una definición por símbolo).
  window.EnsembleListening = { aplicarEscucha, avisarALosQueEscuchan, estadoDeLaEscucha, huellaDelLead, stats };
  if (typeof DEBUG_LOGGING !== "undefined" && DEBUG_LOGGING) console.log("[EnsembleListening] cargado");
})();
