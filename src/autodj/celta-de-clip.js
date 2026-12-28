/**
 * CELTA · EL CONJUNTO Y LA TONADA REAL
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14 (sexta tanda; antes salieron
 * ingravidez, flamenco, balcánica, el comping y la electrónica). Cuerpo idéntico línea
 * por línea, probado con `clip-midi-fingerprint`.
 *
 * QUÉ VIVE AQUÍ: el acompañamiento del conjunto —con sus patrones de jig y de reel, que
 * están aquí arriba porque el 08-17 se descubrió que se reconstruían DENTRO del bucle de
 * compases—, la tonada real del banco de thesession (con su esqueleto de 6/8, el paso de
 * corcheas a rejilla y el reparto de 9/8 y 2/4 sobre los 16 pasos del motor) y las dobles
 * cuerdas del fiddle.
 *
 * LOS AYUDANTES llegan por `window.UtilesDeClipMidi`.
 */
(function() {
  'use strict';

  // Patrones de rasgueo del acompañamiento celta. Estaban declarados DENTRO del bucle
  // de compases de generarConjuntoCelta (2026-08-17): dos tablas constantes realojadas
  // en cada compás de cada clip. Aquí se construyen una sola vez.
  const PATRONES_JIG = [
    [[0, 2], [3, 0], [5, 1], [8, 2], [11, 0], [13, 1]],                    // clásico: dos pulsos con puntillo
    [[0, 2], [5, 0], [8, 2], [13, 0]],                                     // aireado: solo pulsos + eco
    [[0, 2], [2, 0], [3, 0], [5, 1], [8, 2], [10, 0], [11, 0], [13, 1]],   // rodado: la boîte llena
  ];
  // ZORTZIKO (03-10): las 5 corcheas del 5/8 (pasos 0/3/6/10/13 de la rejilla), acento en 1 y 3 (2+3).
  const PATRONES_ZORTZIKO = [
    [[0, 2], [3, 0], [6, 1], [10, 0], [13, 0]],   // las cinco, con el 2+3 marcado
    [[0, 2], [3, 0], [10, 1], [13, 0]],           // la célula del zortziko: corchea, negra, corchea, corchea
    [[0, 2], [6, 1], [10, 0], [13, 0]],           // aireado: el 1 solo y el grupo de 3
  ];
  // SLIP JIG (9/8, 2026-10-16): los tres pulsos (0/5/11) y sus corcheas (0,2,4 · 5,7,9 · 11,12,14 de la rejilla; el
  // reloj las iguala, ver celtaMeter.posicionCompuesta). El banjo calla los acentos 0: le quedan los tres pulsos.
  const PATRONES_SLIP = [
    [[0, 2], [2, 0], [4, 0], [5, 1], [7, 0], [9, 0], [11, 1], [12, 0], [14, 0]],   // las nueve
    [[0, 2], [4, 0], [5, 1], [9, 0], [11, 1], [14, 0]],                           // pulso y tercera corchea
    [[0, 2], [5, 1], [11, 1], [14, 0]],                                           // aireado
  ];
  const PATRONES_REEL = [
    [[0, 2], [2, 0], [4, 1], [6, 0], [8, 2], [10, 0], [12, 1], [14, 0]],   // chug de corcheas
    [[0, 2], [4, 1], [8, 2], [12, 1], [14, 0]],                            // backbeat abierto
    [[0, 2], [3, 0], [6, 1], [8, 2], [11, 0], [14, 1]],                    // sincopado
  ];

  // LA ESCALA ENTERA, CORREGIDA CON EL LEAD (2026-11-06): solo con las clases que el lead toca en ESTE clip de dos
  // compases, a la escala le faltaban grados y la «tercera» de la segunda voz sobre Mi saltaba al La (una cuarta): la
  // flauta del zortziko iba a terceras y cuartas sin criterio. Se parte de la escala de la canción y cada clase del lead
  // que no está en ella sustituye a UNA vecina de semitono (el Fa♯ de la tonada en lugar del Fa de la tabla, no el Sol
  // que el lead también canta): siete grados, en el modo de la tonada. Intervalos relativos a la tónica.
  function escalaDeLaTonadaConElLead(escalaDeLaCancion, clasesDelLead, tonica) {
    const relativa = (clase) => ((clase - (((tonica % 12) + 12) % 12)) % 12 + 12) % 12;
    const delLead = [...clasesDelLead].map(relativa);
    if (!Array.isArray(escalaDeLaCancion) || escalaDeLaCancion.length < 7) return delLead.sort((a, b) => a - b);
    const fusion = new Set(escalaDeLaCancion.map((intervalo) => ((intervalo % 12) + 12) % 12));
    const tocadas = new Set(delLead);
    for (const clase of delLead) {
      if (fusion.has(clase)) continue;
      const vecina = [(clase + 11) % 12, (clase + 1) % 12].find((otra) => fusion.has(otra) && !tocadas.has(otra));
      if (vecina !== undefined) fusion.delete(vecina);
      fusion.add(clase);
    }
    return [...fusion].sort((a, b) => a - b);
  }

  // LA SEGUNDA VOZ SE POSA EN EL ACORDE AL ESCRIBIRSE (2026-11-06, el usuario: «la flauta parece que va a lo suyo»). A
  // terceras paralelas por encima, la nota larga del lead en la 5.ª del acorde da la 7.ª, y la del lead en su 2.ª, la
  // 4.ª: la regla del solista (FuerteEsAcorde, la nota tenida a un semitono del acorde) la subía después a la raíz y la
  // segunda voz quedaba a una cuarta (11 % de sus intervalos con el lead). Como en una banda de verdad, la segunda voz
  // cambia de lado: la tercera por debajo, que en el registro de la flauta suena una sexta por encima del lead —sigue
  // siendo terceras/sextas paralelas— y cae en el acorde. Solo en las notas largas: las cortas son de paso.
  function terceraQueCaeEnElAcorde(alturaDelLead, terceraArriba, terceraAbajo, raizDelCompas, duracion) {
    const arriba = terceraArriba(alturaDelLead);
    const fuerte = window.FuerteEsAcorde;
    if (duracion < 4 || !Number.isFinite(Number(raizDelCompas)) || !fuerte?.acordeReal || !fuerte?.escalaViva) return arriba;
    const escala = fuerte.escalaViva();
    if (!escala) return arriba;
    const acorde = fuerte.acordeReal(Number(raizDelCompas), escala, false);
    const clase = (altura) => ((Math.round(altura) % 12) + 12) % 12;
    if (acorde.has(clase(arriba))) return arriba;
    const abajo = terceraAbajo(alturaDelLead) + 12;
    return acorde.has(clase(abajo)) ? abajo : arriba;
  }

  function segundaVozDeLaFlauta(notasUnisono, notasDelLead, clip, largoDelClip, pasosPorCompas, tonica, escala, tradicionDeBanda, raizDelCompas, registro) {
    return window.SegundaVozCelta.componer({
      notasUnisono, notasDelLead, pasosPorCompas, tonica, escala, tradicionDeBanda, raizDelCompas, registro,
      compasInicial: Math.round(Number(clip.startBar) || 0),
      compases: Math.max(1, Math.round(largoDelClip / pasosPorCompas)),
    });
  }

  function generarConjuntoCelta(midiClip, contexto) {
    const { clip, trackLower, assignedInstrument, chordRootForClip, chordRootPerBarForClip, traceComposition } = contexto;
    const spbC = window.STEPS || 16;
    const barsC = Math.min(Math.max(1, Math.round(Number(clip.durationBars) || 1)), 8);
    const lenC = barsC * spbC;
    const rootAt = (b) => {
      const r = (Array.isArray(chordRootPerBarForClip) && Number.isFinite(Number(chordRootPerBarForClip[b])))
        ? Number(chordRootPerBarForClip[b]) : chordRootForClip;
      return Number.isFinite(r) ? r : 48;
    };
    const esViento = /(flute|whistle|wind|ney|pipe|tin)/.test(trackLower);
    // 2ª VOZ DE VIENTO: REACTIVADA (2026-07-28). Estuvo muda desde el 09-07 con este
    // motivo: "el banco transverse-flute es escaso (10 muestras/3 octavas → pitch-shift
    // fuerte) y doblando al fiddle sonaba artificial". La razón era buena Y LA PREMISA HA
    // CADUCADO: ese banco tiene hoy 77 zonas, rango 59-97 y hueco máximo de UN semitono
    // — o sea prácticamente cromático, sin el pitch-shift que lo hacía sonar a plástico.
    //
    // Lo notó el usuario antes que el código: "el banco de la flauta creo que ya está
    // mucho más completo". Medido: 13 zonas el banco `flute` (ese sigue escaso) pero 77 el
    // `transverse-flute`, que es el que usa el celta.
    //
    // Se invierte el knob: ahora suena por defecto y window.CELTA_WIND_2NDVOICE = false la
    // vuelve a callar. Si al oírla sigue sonando artificial, ese es el interruptor — pero
    // ya no por falta de muestras.
    if (esViento && window.CELTA_WIND_2NDVOICE === false) {
      midiClip.notes = [];
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "CeltaWindOff", role: "wind-muted" });
      return true;
    }
    // 1) VIENTO → UNÍSONO con el fiddle: copia la melodía del lead del MISMO compás (octava
    //    arriba, registro de whistle). Si el lead aún no se generó este ciclo, cae a bordón.
    if (esViento) {
      let leadNotes = null; midiClip.__segundaDeTonada = false;
      try {
        const leadClips = (typeof window.getClipsForTrack === "function") ? window.getClipsForTrack("lead") : [];
        const lc = leadClips.find((c) => Math.round(Number(c.startBar) || 0) === Math.round(Number(clip.startBar) || 0));
        const lmc = lc && ((window.midiClips && lc.midiClipId != null) ? window.midiClips[lc.midiClipId] : (lc.midiClip || lc));
        if (lmc && Array.isArray(lmc.notes) && lmc.notes.length >= 3) leadNotes = lmc.notes;
        // ZORTZIKO (03-10): la flauta dobla la TONADA DE ZORTZIKO (la misma que toca el lead tras su idioma);
        // el clip del lead puede llevar aún la melodía del modelo en 4/4 y la flauta tocaba otra cosa a destiempo.
        // …PERO SI EL LEAD YA TOCA LA TONADA, SE DOBLA AL LEAD (2026-11-06, el usuario: «la flauta parece que va a lo suyo»):
        // la vasca recién calculada no es la que suena —al lead le corrige la regla del solista ~80 notas por canción, se
        // pliega y cierra el período—, y la flauta hacía su tercera sobre una melodía que nadie tocaba (medido: 3 % de
        // notas iguales al lead en el mismo paso). Ahora la vasca solo cuando el clip del lead aún no la lleva; y el lead,
        // al terminar, avisa a la flauta que lo dobla (EnsembleListening.avisarALosQueEscuchan).
        const leadYaTocaLaTonada = Boolean(leadNotes && lc && /^CelticTuneReal/.test(String((lc.__compositionTrace || {}).generator || '')));
        // Lo que dobló, apuntado: si el lead cambia después, su aviso regenera esta flauta ('' = dobló la vasca en bruto).
        midiClip.__leadQueDobla = leadYaTocaLaTonada && window.EnsembleListening?.huellaDelLead ? window.EnsembleListening.huellaDelLead(leadNotes) : '';
        const rejilla58 = !leadYaTocaLaTonada && window.ZORTZIKO_58 !== false && typeof window.celtaMeter === 'function' && window.celtaMeter() === '5/8' ? window.celtaMeter : null;
        if (rejilla58 && typeof rejilla58.tonadaDeZortziko === 'function') {
          const pasos = window.STEPS || 16;
          // POR EL COMPÁS MUSICAL, COMO EL LEAD (2026-11-06, el usuario: «la flauta parece que va a lo suyo»): el idioma del lead
          // pide la tonada por compasMusicalDelClip (el compás local de la ventana + las vueltas del arreglo) y aquí se pedía
          // por el local; tras la primera vuelta de la ventana la flauta tocaba otro compás de la misma tonada (medido: 3 % de
          // notas iguales al lead en el mismo paso).
          const tonada = rejilla58.tonadaDeZortziko(window.UtilesDeClipMidi.compasMusicalDelClip(clip), Math.max(1, Math.round(lenC / pasos)), pasos,
            (typeof window.getAutoComposerScaleIntervals === "function") ? window.getAutoComposerScaleIntervals(null) : null,
            Number(state.autoComposerPhraseRoot) || 62,
            // La flauta dobla al lead: si el medley levanta el tono, sube con él (raíz de casa + levantada, igual que el lead).
            (pitch, startStep, durationSteps, velocity) => ({ pitch: pitch + (Number(state.autoComposerKeyShift) || 0), startStep, durationSteps, velocity, selected: false }));
          if (tonada && tonada.length >= 3) leadNotes = tonada;
        }
      } catch (e) { window.RedDeFallos?.avisar(e, 'la flauta del zortziko'); }
      if (leadNotes) {
        // HETEROFONÍA (no doblaje estéril): el whistle toca la MISMA tonada que el fiddle
        // pero como un 2º intérprete — micro-variación de dinámica y SUS PROPIOS adornos
        // (un cut fugaz donde el fiddle no lo puso). Determinista por compás+nota, así que
        // las dos voces divergen en los adornos pero clavan la melodía.
        const heteroOn = true;
        const seedW = (Math.round(Number(clip.startBar) || 0) * 2654435761) >>> 0;
        const jit = (i) => { let x = (seedW + (i >>> 0) * 40503 + 0x9e3779b9) >>> 0; x ^= x >>> 15; x = (x * 2246822519) >>> 0; return (x >>> 0) % 100; };
        // ALIVIO DE VOCES en pasajes DENSOS (queja "en partes rápidas/densas faltan notas" =
        // robo de voz: violín + whistle doblando CADA roll + cello/acordeón sostenidos superan el
        // tope de voces y se cae el lead). Idiomático: en una sesión, cuando el fiddle se lanza a
        // un pasaje rápido de corcheas/rolls, el whistle NO clava cada nota — toca el ESQUELETO
        // (notas en pulso) y deja respirar. Así el whistle dobla menos voces justo donde explotan
        // y el fiddle (protagonista) deja de quedarse sin voz.
        const densoBar = leadNotes.length > 10;
        // ARMONÍA A 3ª: el irlandés/gaélico es UNÍSONO-octava
        // (heterofonía de sesión, lo auténtico) → la 2ª voz dobla. Pero escocés/bretón/gallego/
        // vasco son tradiciones de BANDA que armonizan: ahí la 2ª voz sube una 3ª DIATÓNICA sobre
        // la octava (se queda en registro de flauta y suena a "segunda" de verdad, no a clon).
        const subUnison = String(window.UtilesDeClipMidi.recetaVivaDeCancion().subgenre || "").toLowerCase();
        const modoArmonia = /escoces|breton|celta|vasco/.test(subUnison);
        const escalaUnison = (typeof window.getAutoComposerScaleIntervals === "function")
          ? window.getAutoComposerScaleIntervals(null) : null;
        const tonicaUnison = window.KeyModulation.tonicaViva(62);   // la 3ª se cuenta en el tono en que suena el lead
        // EL MODO LO DICTA LA TONADA, NO LA TABLA (2026-08-07, detector `voz-en-otro-modo`
        // en celtic: la flauta usaba un 73% de clases que NINGUNA otra voz tocaba). La
        // escala declarada del género es `celtic` = dorio, con b3; pero cuando el lead sale
        // del corpus de tonadas REALES (CelticTuneReal), su modo es el que transcribió el
        // músico y puede no tener esa b3 — medido: lead en G tocando G/A/E/F/F# y la
        // segunda voz metiendo Bb encima, que es exactamente "una voz en otro modo".
        // Armonizar con la escala genérica es aplicar una tabla a una melodía que no la
        // sigue. Aquí se prefiere el VOCABULARIO REAL del lead (sus clases de nota) y solo
        // se cae a la tabla si la frase es demasiado corta para deducirlo (<4 clases).
        const clasesDelLead = new Set();
        for (const n of leadNotes) {
          if (n && Number.isFinite(n.pitch)) clasesDelLead.add(((Math.round(n.pitch) % 12) + 12) % 12);
        }
        const usarVocabularioDelLead = clasesDelLead.size >= 4;
        const escalaDeLaTonada = usarVocabularioDelLead ? escalaDeLaTonadaConElLead(escalaUnison, clasesDelLead, tonicaUnison) : null;
        const terceraDiatonica = (p, grados) => {
          const esc = escalaDeLaTonada
            || ((Array.isArray(escalaUnison) && escalaUnison.length) ? escalaUnison : [0, 2, 3, 5, 7, 9, 10]);
          const rel = ((((Math.round(p) - tonicaUnison) % 12) + 12) % 12);
          let idx = -1;
          for (let i = 0; i < esc.length; i += 1) { if (((((esc[i]) % 12) + 12) % 12) === rel) { idx = i; break; } }
          if (idx < 0) return p + (grados > 0 ? 4 : -3);                // nota cromática → 3ª aprox
          const octava = Math.round(p) - (tonicaUnison + esc[idx]);
          let ni = idx + grados; let aj = 0;
          while (ni >= esc.length) { ni -= esc.length; aj += 12; }
          while (ni < 0) { ni += esc.length; aj -= 12; }
          return tonicaUnison + esc[ni] + octava + aj;
        };
        const terceraDiatonicaArriba = (p) => terceraDiatonica(p, 2);
        const terceraDiatonicaAbajo = (p) => terceraDiatonica(p, -2);
        const segundaConPapeles = Boolean(window.SegundaVozCelta && window.SegundaVozCelta.conPapeles !== false); const wn = [];
        // UNA NOTA A LA VEZ (2026-11-06): la flauta es un viento, no toca acordes. Copiaba también las dobles cuerdas del
        // lead (el acordeón y el fiddle tocan dos notas en el mismo golpe) y su nota de abajo, subida a la tercera, rozaba
        // a una 2.ª la de arriba del lead (15 % de sus notas). De cada golpe, la más aguda: la melodía.
        const masAgudaPorPaso = new Map();
        for (const nota of leadNotes) {
          const paso = Math.round(Number(nota && nota.startStep) || 0);
          const previa = masAgudaPorPaso.get(paso);
          if (nota && Number.isFinite(Number(nota.pitch)) && (!previa || Number(nota.pitch) > Number(previa.pitch))) masAgudaPorPaso.set(paso, nota);
        }
        leadNotes = leadNotes.filter((nota) => masAgudaPorPaso.get(Math.round(Number(nota && nota.startStep) || 0)) === nota);
        const { registroDeLaVoz, sueloDelUnisono, techoDelUnisono, octavaDeLaFrase } = unisonoEnElBanco(trackLower, leadNotes);   // 12-28: la frase ENTERA al registro del banco
        leadNotes.forEach((n, i) => {
          const startStepRaw = Math.round(Number(n.startStep) || 0);
          const durRaw = Math.max(1, Math.round(Number(n.durationSteps) || 1));
          // En compás denso, el whistle SALTA los ornamentos cortos fuera de pulso (deja que el
          // fiddle haga sus rolls solo) → toca solo el esqueleto en pulsos. Recorta el robo de voz.
          if (densoBar && durRaw <= 1 && (startStepRaw % 4 !== 0)) return;
          // El whistle/flauta DOBLA la tonada del fiddle al UNÍSONO (misma octava), como en una
          // sesión irlandesa real — fiddle y flauta van juntos en el mismo registro. Antes doblaba
          // OCTAVA ARRIBA → flotaba agudo sobre el violín y "sonaba raro, como voces", y en las
          // notas graves del fiddle (bajo el banco de flauta=60) caía a synth. Unísono = mezcla.
          // El plegado mantiene la flauta en su registro cómodo (60-84). Restaurar octava:
          // CELTA_FLUTE_OCTAVE (inlineado el 2026-10-16: siempre activo) = true. (En armonía de banda sube la 3ª sobre el unísono.)
          let pitch = (Number(n.pitch) || 60) + octavaDeLaFrase;
          // La 3ª sobre CADA nota (la tonada clonada un grado arriba) solo sin SegundaVozCelta (2026-11-16).
          if (modoArmonia && !segundaConPapeles) {                      // 2ª voz a 3ª (escocés/bretón/gallego)
            const compasDeLaNota = Math.floor(Math.max(0, Math.round(Number(n.startStep) || 0)) / spbC);
            pitch = terceraQueCaeEnElAcorde(pitch, terceraDiatonicaArriba, terceraDiatonicaAbajo, chordRootPerBarForClip ? rootAt(compasDeLaNota) : null, durRaw);
          }
          while (pitch > techoDelUnisono) pitch -= 12;
          while (pitch < sueloDelUnisono) pitch += 12;
          const startStep = Number(n.startStep) || 0;
          const dur = Math.max(1, Number(n.durationSteps) || 1);
          const h = heteroOn ? jit(i) : 50;
          // AGÓGICA HEREDADA: el whistle hereda el microShift del fiddle (almaAtlantica) para que
          // las dos voces RESPIREN JUNTAS (queja "flauta y violín no respiran igual"). + un pelín
          // de jitter (±4ms) para que sea un 2º intérprete, no un clon de reloj.
          const baseShift = Number(n.microShift) || 0;
          const microShift = baseShift ? Number((baseShift + ((h % 9) - 4) * 0.001).toFixed(4)) : 0;
          // El whistle adorna donde le sale: cut propio en nota larga (~16%), distinto del fiddle.
          if (dur >= 3 && h < 16) {
            wn.push({ pitch: Math.min(techoDelUnisono + 2, pitch + 2), startStep, durationSteps: 1, velocity: Math.max(1, Math.round((Number(n.velocity) || 80) * 0.5)), microShift, selected: false });
            wn.push({ pitch, startStep: startStep + 1, durationSteps: dur - 1, velocity: Math.max(1, Math.round((Number(n.velocity) || 80) * 0.78)), microShift, selected: false });
          } else {
            // Micro-variación de dinámica (±8%): respira como un 2º músico, no como un clon.
            const vmul = heteroOn ? (0.74 + (h % 17) * 0.005) : 0.78;
            wn.push({ pitch, startStep, durationSteps: dur, velocity: Math.max(1, Math.round((Number(n.velocity) || 80) * vmul)), microShift, selected: false });
          }
        });
        // LA SEGUNDA VOZ CON PAPELES (2026-11-16, segunda-voz-celta.js); el unísono de arriba es uno de ellos.
        const conPapeles = segundaConPapeles ? segundaVozDeLaFlauta(wn, leadNotes, clip, lenC, spbC, tonicaUnison,
          escalaDeLaTonada || (Array.isArray(escalaUnison) ? escalaUnison : null), modoArmonia, rootAt, registroDeLaVoz) : null;
        midiClip.notes = conPapeles || wn;
        midiClip.length = lenC;
        midiClip.__segundaDeTonada = Boolean(conPapeles);   // los pases genéricos no la reescriben (esTonadaIntacta)
        if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: conPapeles ? "CeltaSegundaVoz" : "CeltaUnison", role: "wind-unison" });
        return true;
      }
    }
    // 2) ACOMPAÑAMIENTO — dos roles según instrumento y metro:
    //   a) COMPING PLUCKED (acordeón/guitarra/bouzouki/mandolina/banjo/cittern): RASGUEO de
    //      sesión. Acorde ABIERTO (raíz+5ª+octava, modal SIN 3ª = sonido DADGAD/drone) golpeado
    //      en un patrón folk que EMPUJA la tonada — reel(4/4)=chug de corcheas con jerarquía de
    //      acento; jig(6/8)=los dos pulsos con puntillo. Es lo que separa "sesión de pub" del
    //      "celta-ambient/new age" (la queja: el fondo era un pad sostenido).
    //   b) PAD SOSTENIDO (cello/strings/pad/organ/arpa): bordón continuo raíz+5ª = colchón épico.
    //   El AIRE lento (free) NUNCA se rasguea (rubato) → siempre bordón.
    const recipeC = window.UtilesDeClipMidi.recetaVivaDeCancion();
    const nombreC = String(recipeC.name || "").toLowerCase();
    const subC = String(recipeC.subgenre || "").toLowerCase();
    // UNA SOLA LISTA DE AIRES (2026-09-14). Aquí vivía un regex propio —aire|sean|lament|air—
    // mientras `celtaMeter()` (celta-idiom, la autoridad del compás) reconoce además eresia,
    // alala, caoine y elegia. Resultado de la divergencia: las caras de aire que no se llaman
    // "aire" caían en la rama de COMPING y recibían un rasgueo de reel encima de un lamento.
    // Se vio al declarar `instrument` en celta: un banjo rasgueando una alalá gallega.
    // Listas gemelas que divergen = el patrón que vigila check:gemelas; se consulta la
    // autoridad y el regex local queda solo como respaldo si el módulo no ha cargado.
    const esAireC = (typeof window.celtaMeter === 'function')
      ? window.celtaMeter() === 'free'
      : (/(aire|sean|lament|air|eresia|alala|alalá|caoine|elegia)/.test(nombreC) || /sean/.test(subC));
    // EL RASGUEO SIGUE AL COMPÁS DE LA CARA (2026-10-16): el regex de aquí solo veía jig/slip/slide, mientras el
    // bodhrán (celtaMeter, la autoridad) toca 6/8 también en fandango, hanter-dro, muiñeira y arin-arin — que se
    // llevaban un rasgueo de reel en 4/4 encima de un 6/8. Knob: window.CELTA_68_CORCHEAS_IGUALES = false (el regex).
    const metroC = (typeof window.celtaMeter === 'function') ? window.celtaMeter() : '';
    const esSlipC = metroC === '9/8';
    const esJigC = (window.CELTA_68_CORCHEAS_IGUALES !== false && metroC) ? metroC === '6/8' : /(jig|slip|slide)/.test(nombreC);
    const instrC = assignedInstrument.toLowerCase();
    const esComping = !esAireC
      && (/(accordion|guitar|bouzouki|cittern|mandolin|mandola|banjo)/.test(trackLower)
        || /(accordion|guitar|bouzouki|cittern|mandolin|mandola|banjo)/.test(instrC));
    // Hash determinista (compás,paso) → micro-jitter de dinámica (rasgueo humano, no robótico).
    const hb = (b, s) => { let x = (((b + 1) * 374761393 + (s + 1) * 668265263) >>> 0); x ^= x >>> 13; x = (x * 1274126177) >>> 0; return (x >>> 0) % 100; };
    const backing = [];
    // SIN BORDÓN EN LA DANZA (2026-10-11, el usuario: el fiddle celta «parece más una gaita que violines»). En un
    // reel sonaban DOS bordones continuos de raíz y quinta a la vez —chelo y arpa, CeltaDrone— más la flauta al
    // unísono: violín + bordón es el sonido de una gaita. En una sesión de reel o jig no hay bordón (eso es de la
    // gaita); hay rasgueo, bodhrán y, si acaso, un arpa que PULSA el acorde. En la danza el arpa pulsa el acorde
    // abierto en los dos pulsos del compás y el chelo y los pads callan (la raíz ya la lleva el contrabajo). Los
    // aires lentos conservan su bordón: ahí es idioma. Knob: window.CELTA_BORDON_EN_DANZA = true (el de antes).
    const sinBordonEnDanza = !esAireC && !esComping && window.CELTA_BORDON_EN_DANZA !== true;
    const esArpaC = /(harp|arpa)/.test(trackLower) || /(harp|arpa)/.test(instrC);
    for (let b = 0; b < barsC; b += 1) {
      let raiz = rootAt(b);
      if (sinBordonEnDanza) {
        if (!esArpaC) continue;
        // La raíz del acorde en 43-55 (debajo de la tonada, encima del contrabajo), dentro de la tesitura del arpa según
        // su ficha: colocada por módulo, no con un while propio (check:instrumentos, PLIEGUES-A-MANO).
        const tesituraArpa = window.FichasDeInstrumento ? window.FichasDeInstrumento.tesituraDe(instrC) : null;
        const graveArpa = Math.max(43, tesituraArpa ? tesituraArpa.grave : 43);
        raiz = graveArpa + ((((Math.round(raiz) - graveArpa) % 12) + 12) % 12);
        const metroDelArpa = esSlipC ? '9/8' : esJigC ? '6/8' : '4/4';
        for (const [paso, fuerza, cuerdas] of figuraDelArpa(metroDelArpa, Math.floor(spbC / 2), Math.max(0, Math.round(Number(clip.startBar) || 0)) + b)) {
          for (const cuerda of cuerdas) backing.push({
            pitch: raiz + INTERVALOS_DEL_ARPA[cuerda], startStep: b * spbC + paso, durationSteps: 6, velocity: fuerza - cuerda * 4, selected: false,
          });
        }
        continue;
      }
      if (esComping) {
        while (raiz > 55) raiz -= 12;                                            // acorde abierto grave (G2-G3)
        while (raiz < 43) raiz += 12;
        // EL BANJO RASGUEA COMO UN BANJO (2026-10-15, el usuario en celta: «el banjo suena un poco sucio? le falta
        // brillo?», «y toca como muy rápido?»). El banjo es el `instrument` de TODAS las caras celtas y heredaba el
        // rasgueo de guitarra: raíz+5ª en Sol2-Sol3 y corcheas seguidas. Dos cosas que un banjo no hace: no baja de
        // Re3 (su ficha empieza en 50; por debajo el banco de seis cuerdas es el más sucio, con la octava de abajo
        // sonando tanto como la nota en el Sol2) y su chasquido seco no se funde como el de una guitarra —ocho por
        // compás a ritmo de reel suenan a ametralladora—. Sube a su tesitura (colocado por su ficha, no a mano) y
        // calla los rasgueos fantasma (acento 0): quedan los pulsos y los contratiempos que marcan el compás.
        // Knob: window.BANJO_RASGUEO_DE_SESION = false (el de antes).
        const esBanjoC = /banjo/.test(instrC) && window.BANJO_RASGUEO_DE_SESION !== false;
        if (esBanjoC) {
          const tesituraBanjo = window.FichasDeInstrumento ? window.FichasDeInstrumento.tesituraDe(instrC) : null;
          const graveBanjo = Math.max(50, tesituraBanjo ? tesituraBanjo.grave : 50);
          raiz = graveBanjo + ((((Math.round(raiz) - graveBanjo) % 12) + 12) % 12);
        }
        const quinta = raiz + 7;
        const octava = raiz + 12;
        // VARIANTE DE BACKING POR CANCIÓN (medido: accomp=1 en eval:variety —
        // el acordeón tocaba SIEMPRE el mismo rasgueo): 3 patrones por metro,
        // elegidos por canción (determinista). Se publica en
        // state.autoComposerSessionAccomp para que el auditor lo vea.
        const varStrum = (Math.abs(Number(state.autoComposerSongCounter) || 0) + 1) % 3; // +1: desacoplado de la variante de drums
        const esZortzikoC = window.ZORTZIKO_58 !== false && typeof window.celtaMeter === 'function' && window.celtaMeter() === '5/8';
        const patron = esZortzikoC ? PATRONES_ZORTZIKO[varStrum] : esSlipC ? PATRONES_SLIP[varStrum] : esJigC ? PATRONES_JIG[varStrum] : PATRONES_REEL[varStrum];
        state.autoComposerSessionAccomp = Object.assign({}, state.autoComposerSessionAccomp, { celtaStrum: (esZortzikoC ? 'zortziko' : esSlipC ? 'slip' : esJigC ? 'jig' : 'reel') + '-v' + varStrum });
        for (const [st, acento] of patron) {
          if (esBanjoC && acento === 0) continue;
          const velBase = acento === 2 ? 70 : (acento === 1 ? 54 : 38);
          const vel = Math.max(20, Math.min(110, velBase + (hb(b, st) % 9) - 4)); // jitter humano ±4
          const dur = acento === 2 ? 3 : 2;                                       // rasgueo que decae (no sostiene)
          const ini = b * spbC + st;
          backing.push({ pitch: raiz, startStep: ini, durationSteps: dur, velocity: vel, selected: false });
          backing.push({ pitch: quinta, startStep: ini, durationSteps: dur, velocity: Math.round(vel * 0.9), selected: false });
          // BORDÓN = raíz+5ª (sin la 8ª): la octava añadía una 3ª voz por acento que engordaba el
          // pool justo en los downbeats densos (robo de voz → "faltan notas"). Con el sub-drone que
          // respira (drone-layer, paso 3) dando ya el grave, la 8ª aquí es redundante. raíz+5ª = el
          // bordón modal abierto (DADGAD) limpio.
        }
      } else if (/(string|cello)/.test(trackLower)) {
        // STRINGS: sostenido ALTO y SUAVE (una nota larga, registro medio-alto) que COMPLEMENTA
        // el bordón grave del pad, en vez de DUPLICARLO. Antes pad y strings tocaban el MISMO
        // bordón raíz+5ª grave → colchón redundante que espesa/tapa (audit: 10 colisiones + drone
        // repetido). Ahora difieren en registro y contenido → no duplican.
        // …Y EL CHELO, EN SU SITIO (2026-09-11, usuario en celta: "¿violines o violas?"). Este sostenido "alto"
        // subía el chelo a 55-79 y en las fichas vivía en 55-69 (mediana 55-66) con el atril pidiendo [40,58]: el
        // registro tenor del chelo, que suena a viola al lado del violín. Ahora es el bordón GRAVE de la sesión
        // (40-58) y es el pad el que sube una octava para no doblarle la raíz.
        while (raiz > 58) raiz -= 12;
          while (raiz < 40) raiz += 12;
        backing.push({ pitch: raiz, startStep: b * spbC, durationSteps: spbC, velocity: 32, selected: false });
      } else {
        raiz -= 12;                                                              // pad/organ/harp: bordón GRAVE
        while (raiz > 55) raiz -= 12;
        while (raiz < 36) raiz += 12;
        // Con el chelo abajo (ver la rama de strings), el pad sube una octava: 48-60 en vez de 36-55, para no
        // tocar la misma raíz grave que el chelo.
        while (raiz < 48) raiz += 12;
          while (raiz > 60) raiz -= 12;
        // VARIANTE DE DRONE por canción Y por bloque de 8 compases (auditoría 07-23 "demasiado
        // CeltaDrone repetido/hash repetido"): antes la variante era fija toda la canción → el
        // bordón era un colchón estático. Ahora rota A/B/C dentro de la canción (cada 8 compases
        // el bordón cambia de gesto: clásico → puro → móvil) — evolución sin dejar de ser drone.
        // En el zortziko (5/8, 2+3) el bordón se parte en el 2º apoyo (paso 6), no a mitad de compás (03-10).
        const corteDelBordon = (window.ZORTZIKO_58 !== false && typeof window.celtaMeter === 'function' && window.celtaMeter() === '5/8') ? 6
          : esSlipC ? 11 : Math.floor(spbC / 2);   // slip jig (9/8): la 5ª entra en el tercer pulso, no a mitad de un pulso
        const barAbsDrone = Math.max(0, Math.round(Number(clip.startBar) || 0)) + b;
        const varDrone = ((Math.abs(Number(state.autoComposerSongCounter) || 0) + 2) + Math.floor(barAbsDrone / 8)) % 3;
        if (varDrone === 0) {
          backing.push({ pitch: raiz, startStep: b * spbC, durationSteps: spbC, velocity: 52, selected: false });
          backing.push({ pitch: Math.min(67, raiz + 7), startStep: b * spbC + corteDelBordon, durationSteps: spbC - corteDelBordon, velocity: 42, selected: false });
        } else if (varDrone === 1) {
          backing.push({ pitch: raiz, startStep: b * spbC, durationSteps: spbC, velocity: 50, selected: false });
        } else {
          backing.push({ pitch: raiz, startStep: b * spbC, durationSteps: corteDelBordon, velocity: 52, selected: false });
          backing.push({ pitch: Math.min(67, raiz + 7), startStep: b * spbC + corteDelBordon, durationSteps: spbC - corteDelBordon, velocity: 48, selected: false });
        }
        state.autoComposerSessionAccomp = Object.assign({}, state.autoComposerSessionAccomp, { celtaDrone: 'v' + varDrone });
      }
    }
    midiClip.notes = backing;
    midiClip.length = lenC;
    if (typeof normalizeMidiClipNotePositionsInClip === "function") normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({
      generator: esComping ? "CeltaStrum" : (sinBordonEnDanza ? (esArpaC ? "CeltaArpaPulsada" : "CeltaSinBordon") : "CeltaDrone"),
      role: esComping ? "strum-backing" : (sinBordonEnDanza ? "dance-backing" : "drone-backing"),
    });
    return true;
  }

  // EL ARPA CAMBIA DE FIGURA CON LA TONADA (2026-12-26, juez: SIN-NOVEDAD del arpa en fandango, gavotte, highland-fling y
  // tres danzas más: el mismo acorde en bloque en los dos pulsos del compás, la canción entera). Quien acompaña una danza
  // con arpa cambia de mano izquierda cada vez que la tonada pasa de la parte A a la B (dieciséis compases): el acorde en
  // bloque, el bajo contestado por las cuerdas agudas, o el acorde roto en corcheas. La ida y vuelta por las tres cuerdas
  // se guarda para la última vuelta. Siguen siendo pulsaciones que se apagan: no vuelve el bordón continuo (el violín con
  // bordón sonaba a gaita, 10-11). Cada golpe: [paso, fuerza, cuerdas] con las cuerdas raíz, quinta y octava.
  const INTERVALOS_DEL_ARPA = [0, 7, 12];
  const COMPASES_DE_LA_PARTE_REPETIDA = 8 * 2;   // ocho compases de tonada, dos veces
  const CORCHEAS_DEL_ARPA = { '9/8': [0, 2, 4, 5, 7, 9, 11, 12, 14], '6/8': [0, 3, 5, 8, 11, 13], '4/4': [0, 4, 8, 12] };
  function figuraDelArpa(metro, mitadDelCompas, compasDeLaCancion) {
    const pulsos = metro === '9/8' ? [[0, 62], [5, 50], [11, 54]] : [[0, 62], [mitadDelCompas, 54]];
    const corcheas = CORCHEAS_DEL_ARPA[metro];
    const esPulso = (paso) => pulsos.some(([pasoDelPulso]) => pasoDelPulso === paso);
    if ((window.SeccionQueVuelve?.ultimaVuelta?.tramo?.(compasDeLaCancion) || 0) > 0) {
      const idaYVuelta = [0, 1, 2, 1];
      return corcheas.map((paso, indice) => [paso, esPulso(paso) ? 60 : 48, [idaYVuelta[indice % idaYVuelta.length]]]);
    }
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const parte = (cancion + Math.floor(compasDeLaCancion / COMPASES_DE_LA_PARTE_REPETIDA)) % 3;
    if (parte === 1) return pulsos.map(([paso, fuerza], indice) => [paso, fuerza, indice === 0 ? [0] : [1, 2]]);
    if (parte === 2) return corcheas.map((paso, indice) => [paso, esPulso(paso) ? 60 : 46, [indice % 3]]);
    return pulsos.map(([paso, fuerza]) => [paso, fuerza, [0, 1, 2]]);
  }

  function aplicarDoblesCuerdasFiddle(midiClip, raizDelCompas) {
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const recetaDS = (typeof window.getActiveSongRecipe === "function") ? window.getActiveSongRecipe() : null;
    const esDanzaRapida = recetaDS && !recetaDS.calma
      && (Number(recetaDS.energy) || 1) >= 1.0
      && !/(aire|sean|lament|eresia|caoineadh|alala|harp)/.test(String(recetaDS.name || ""));
    if (!esDanzaRapida) return;
    // v2: el bordón es una CUERDA AL AIRE ARMÓNICA — la fundamental o la quinta del ACORDE del compás, plegada a
    // la zona de cuerdas [55-69] y CONSTANTE dentro del compás (drone real de fiddle). La v1 usaba quinta PARALELA
    // a la melodía = organum raro ("cada melodía por su lado") y chocaba con la armonía.
    const SPB_DS = window.STEPS || 16;
    const bordones = [];
    const ocupados = new Set(midiClip.notes.map((n) => `${n.startStep}:${n.pitch}`));
    const bordonDelCompas = (barIdx) => {
      const raiz = Number(raizDelCompas(barIdx));
      const candidatos = [];
      for (const grado of [raiz, raiz + 7]) {
        let p = grado;
        while (p < 55) p += 12;
        while (p > 69) p -= 12;
        if (p >= 55 && p <= 69) candidatos.push(p);
      }
      return candidatos.sort((a, b) => b - a); // preferir el más alto que quepa
    };
    for (const nota of midiClip.notes) {
      if (!nota || !Number.isFinite(nota.pitch)) continue;
      // Calibración de oído 07-06 ("muy denso": +2 ataques/s medidos con bordón en los 4 pulsos): solo los DOS
      // pulsos principales del compás (0 y 8) y como MORDIDA corta (≤2 steps), no nota sostenida.
      if ((Number(nota.startStep) % 8) !== 0) continue;
      const barIdx = Math.floor(Number(nota.startStep) / SPB_DS);
      const raizValida = Number.isFinite(Number(raizDelCompas(barIdx)));
      if (!raizValida) continue;
      const bordon = bordonDelCompas(barIdx).find((p) => p <= nota.pitch - 3);
      if (!bordon || ocupados.has(`${nota.startStep}:${bordon}`)) continue;
      ocupados.add(`${nota.startStep}:${bordon}`);
      bordones.push({
        pitch: bordon,
        startStep: nota.startStep,
        durationSteps: Math.min(2, Math.max(1, Number(nota.durationSteps) || 1)),
        velocity: Math.max(1, Math.round((Number(nota.velocity) || 90) * 0.6)),
        selected: false,
      });
    }
    if (bordones.length) midiClip.notes = midiClip.notes.concat(bordones);
  }

  // bodhrán. 9/8 Y 2/4 (2026-09-11): el slip jig ocupaba 18 pasos por compás sobre una rejilla de 16 y se desfasaba
  // de la batería; ahora sus 9 corcheas se reparten en el compás de 16. La polka en 2/4 va a corchea = 2 pasos: dos
  // compases de polka por compás del motor, que es como se cuenta a su tempo.
  const SKELETON_68_TONADA = [0, 3, 5, 8, 11, 13];
  function corcheasPorCompasDeTonada(tonada) {
    const compasTonada = String(tonada.compas || tonada.meter || '4/4');
    if (compasTonada === '6/8') return 6;
    if (compasTonada === '9/8') return 9;
    if (compasTonada === '12/8') return 12;
    if (compasTonada === '2/4') return 4;
    return 8;
  }
  function corcheaAPasoDeTonada(corcheas, corcheasPorCompas, pasosPorCompas) {
    if (corcheasPorCompas === 6) {
      const compasesEnteros = Math.floor(corcheas / 6);
      const dentro = corcheas - compasesEnteros * 6;
      const indice = Math.min(5, Math.floor(dentro));
      const fraccion = dentro - indice;
      const desde = SKELETON_68_TONADA[indice];
      const hasta = indice + 1 < 6 ? SKELETON_68_TONADA[indice + 1] : pasosPorCompas;
      return compasesEnteros * pasosPorCompas + Math.round(desde + (hasta - desde) * fraccion);
    }
    if (corcheasPorCompas === 9 || corcheasPorCompas === 12) return Math.round(corcheas * pasosPorCompas / corcheasPorCompas);
    return Math.round(corcheas * 2);
  }
  /** ¿Suena una cara de metro libre (aire, sean-nós, lamento), que toca su tonada con cada valor al doble? */
  function elAireVaALaMitad() {
    return typeof window.celtaMeter === 'function' && window.celtaMeter() === 'free';
  }
  function secuenciaDeTonadaCelta(tonada, pasosPorCompas) {
    const corcheasPorCompas = corcheasPorCompasDeTonada(tonada);
    const eventos = Array.isArray(tonada.vuelta)
      ? tonada.vuelta.map((evento) => ({ semis: evento[0], corcheas: Number(evento[1]) || 1, roll: evento[2] === 1 }))
      : [tonada.A, tonada.A, tonada.B, tonada.B].flat()
        .map((par) => ({ semis: window.CelticTuneBank.gradoASemitono(par[0], tonada.mode), corcheas: par[1] || 1, roll: false }));
    const pasos = [];
    let corcheaGlobal = 0;
    for (const evento of eventos) {
      const inicio = corcheaAPasoDeTonada(corcheaGlobal, corcheasPorCompas, pasosPorCompas);
      const fin = corcheaAPasoDeTonada(corcheaGlobal + evento.corcheas, corcheasPorCompas, pasosPorCompas);
      if (evento.semis !== null && Number.isFinite(evento.semis)) pasos.push({ semis: evento.semis, start: inicio, dur: Math.max(1, fin - inicio), roll: evento.roll });
      corcheaGlobal += evento.corcheas;
    }
    const pasosTotales = corcheaAPasoDeTonada(corcheaGlobal, corcheasPorCompas, pasosPorCompas);
    // EL AIRE VA A LA MITAD (2026-11-30, juez de caras: celtic:aire con notas de 3,0 pasos de media y 3 notas por segundo;
    // su carta pide ≥4 pasos y ≤2 notas/s). Las tonadas del banco están escritas en corcheas de 2 pasos, que es la
    // corriente del reel; en las caras de metro libre (aire, sean-nós, lamentos) la misma tonada sonaba a baile lento,
    // no a aire. Ahí cada valor dura el doble: la corchea pasa a negra y la negra a blanca, sin tocar una altura. Lo ven
    // igual el lead y el armonizador (los dos leen esta secuencia).
    const estirar = elAireVaALaMitad() ? 2 : 1;
    if (estirar !== 1) for (const paso of pasos) { paso.start *= estirar; paso.dur *= estirar; }
    return { seq: pasos, tuneSteps: Math.max(pasosPorCompas, Math.ceil(pasosTotales * estirar / pasosPorCompas) * pasosPorCompas) };
  }

  // QUÉ TONADA TOCA ESTA CANCIÓN (el modelo por la cara y el set por número de canción). Lo comparten el escritor
  // del lead y el armonizador de la banda (acordeDeLaTonada), que tienen que ver la MISMA tonada en el mismo compás.
  function eleccionDeTonadaCelta() {
    const rec = window.UtilesDeClipMidi.recetaVivaDeCancion();
    const nombre = String(rec.name || '').toLowerCase();
    let modelGenre = 'celtic-reel';
    // FORMAS DE SESIÓN (2026-09-11, referencia del usuario: hornpipe, polka, strathspey). Tienen tonadas propias en
    // el banco de sesión; si faltan (TONADAS_DE_SESION=false) caen al modelo de antes: el strathspey al aire (lento,
    // bpm 0,42-0,68 — un reel le clavaba corcheas continuas) y hornpipe/polka al reel.
    if (/slip/.test(nombre)) modelGenre = 'celtic-slipjig';
    else if (/hornpipe/.test(nombre)) modelGenre = 'celtic-hornpipe';
    else if (/(polca|polka)/.test(nombre)) modelGenre = 'celtic-polka';
    else if (/strathspey/.test(nombre)) modelGenre = 'celtic-strathspey';
    // EL AIRE, EL SEAN-NÓS Y EL LAMENTO CANTAN LO SUYO (2026-12-25, juez de caras): `sean-nos` y `caoineadh` no casaban con
    // ningún patrón y caían al reel irlandés, tocado a la mitad (elAireVaALaMitad): Cooley's a paso de lamento, 34-46 % de
    // movimiento por grados y casi ninguna frase con reposo. Y `aire` tenía UNA tonada posible. Llevan su banco de aires
    // lentos y de lamentos (celtic-tune-bank); sin él, lo de antes.
    else if (/^(aire|sean-nos)$/.test(nombre) && window.CelticTuneBank.hasTunes('celtic-aire-lento')) modelGenre = 'celtic-aire-lento';
    else if (/caoineadh/.test(nombre) && window.CelticTuneBank.hasTunes('celtic-lamento')) modelGenre = 'celtic-lamento';
    else if (/(air|aire|planxty|alala|lament|balada|slow)/.test(nombre)) modelGenre = 'celtic-air';
    // LA GAVOTTE ES BINARIA (2026-11-16, oído: "en gavotte a veces desafina y entre frases se rompe la
    // melodía"). Estaba en la lista de jigs desde el primer día (07-21) sin motivo escrito, mientras
    // celta-idiom la declara 4/4 y le pone el pulso bretón a negras: un jig de 6/8 en la rejilla de 16
    // (esqueleto 0-3-5-8-11-13) cojeaba contra un bombo recto. Va con el reel, como el an-dro y el plinn,
    // sus vecinas del fest-noz. El hanter-dro sí es ternario y se queda.
    else if (/(jig|muneira|muin|muiñ|arin|fandango|hanter)/.test(nombre)) modelGenre = 'celtic-jig';
    // EL REEL ESCOCÉS TOCA REELS ESCOCESES (2026-10-30, auditoría de caras: GEMELA de `reel` porque el número de canción
    // le daba la MISMA tonada irlandesa; la paleta no las separaba). Sin banco propio, cae al reel irlandés.
    else if (/escoces/.test(nombre)) modelGenre = 'celtic-reel-escoces';
    // LA MARCHA DE GAITA TOCA MARCHAS (2026-11-11, «las melodías son como súper pobres» en pipe-march): no casaba con
    // ningún patrón y caía al reel irlandés. Va después de `escoces` porque su nombre no lo lleva (su subgénero sí).
    else if (/(march|marcha)/.test(nombre)) modelGenre = 'celtic-march';
    if (!window.CelticTuneBank.hasTunes(modelGenre)) {
      if (modelGenre === 'celtic-strathspey') modelGenre = 'celtic-air';
      else if (modelGenre === 'celtic-march') modelGenre = window.CelticTuneBank.hasTunes('celtic-reel-escoces') ? 'celtic-reel-escoces' : 'celtic-reel';
      else if (modelGenre === 'celtic-hornpipe' || modelGenre === 'celtic-polka' || modelGenre === 'celtic-reel-escoces') modelGenre = 'celtic-reel';
    }
    if (!window.CelticTuneBank.hasTunes(modelGenre)) return null;
    // La 3ª de la escala viva decide qué tunes casan con la armonía (ver pickTune).
    const intervalosVivos = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(null) : null;
    const terceraMenorViva = Array.isArray(intervalosVivos)
      ? (intervalosVivos.includes(3) && !intervalosVivos.includes(4) ? true : (intervalosVivos.includes(4) && !intervalosVivos.includes(3) ? false : undefined))
      : undefined;
    const tonadaDeSet = (indiceSet) => window.CelticTuneBank.pickTune(modelGenre, (Number(state.autoComposerSongCounter) || 0) + indiceSet, terceraMenorViva);
    return { modelGenre, tonadaDeSet };
  }

  // EL SET NO VUELVE A EMPEZAR CON LA VENTANA (2026-12-25, juez de caras: COLA-RECICLADA del lead en reel, jig, muneira,
  // whistle-jig, banjo-jig y reel-escoces, y CLIMAX-SIN-ESTRENO en jig). El sitio del set se contaba con el compás del
  // CLIP, que es local a la ventana del arreglo (112 compases) y vuelve a 0 cuando la ventana da la vuelta: medido en la
  // canción 1 de reel, jig y muneira, la primera tonada sonaba del 0 al 63, la segunda del 64 al 110 y en el 112 —a
  // media vuelta de la segunda— volvía la PRIMERA hasta el final; la tercera tonada del set no llegaba a sonar y los
  // últimos 30-70 compases no estrenaban nada. Una sesión encadena dos o tres tonadas y la última entra como subidón
  // («the change»), no se corta una a medias para volver a la de apertura. El compás se lleva al musical (el local más
  // las vueltas de la ventana, como ya hacía aquí el zortziko): el set sigue por donde iba y la tercera tonada entra en
  // el 128, en el tramo final. Lo leen igual el lead y el armonizador. Los aires no son sets (celta-idiom, medley): en
  // metro libre se queda el compás local, como estaba.
  function compasEnElSetCelta(compasLocal) {
    const local = Math.max(0, Math.round(Number(compasLocal) || 0));
    if (elAireVaALaMitad()) return local;
    return window.UtilesDeClipMidi.compasMusicalDelClip({ startBar: local });
  }

  // LA BANDA ARMONIZA LA TONADA (2026-10-17, PLAN-DIEZ F3: boletín «roce sin resolver»). La tonada es real (thesession)
  // pero la banda la acompañaba con la progresión de la sección, elegida sin mirarla: el lector `expresion` daba en celta
  // un 15-17 % de notas en la parte ajenas al acorde y sin resolver (zortziko, planxty, fandango, 3/3), y la MISMA medida
  // sobre las 731 tonadas de Nottingham con su acorde escrito da un 4 % de mediana (p90 13 %): un acompañante de sesión
  // sigue la melodía. Como en bluegrass (fiddle-de-bluegrass.js), la tonada dicta el acorde, pero aquí no viene
  // escrito: se elige el acorde de la escala cuya tríada cubre más tiempo de la tonada en el compás (las notas en la
  // parte cuentan doble), y SOLO si cubre claramente más que el de la progresión modal (NON_BAND_MODAL_PROG, la
  // doble tónica i-i-bVII-bVII, que la consulta en refresh-managed-clip-midi) — si no, manda la progresión.
  // Knob: window.CELTA_ACORDES_DE_LA_TONADA = false.
  const MARGEN_PARA_CAMBIAR_EL_ACORDE = 0.2;
  const notasPorCompasDeTonada = new Map();
  function notasDeLaTonadaEnCompas(compasAbsoluto) {
    const SPB = window.STEPS || 16;
    const receta = window.UtilesDeClipMidi && window.UtilesDeClipMidi.recetaVivaDeCancion ? window.UtilesDeClipMidi.recetaVivaDeCancion() : {};
    const compasDelSet = compasEnElSetCelta(compasAbsoluto);   // el mismo sitio del set que ve el lead
    const clave = [state.autoComposerSongCounter, receta.name, compasAbsoluto, compasDelSet, SPB, window.CELTA_VUELTAS_POR_SET].join('|');
    if (notasPorCompasDeTonada.has(clave)) return notasPorCompasDeTonada.get(clave);
    if (notasPorCompasDeTonada.size > 512) notasPorCompasDeTonada.clear();
    let resultado = null;
    const eleccion = eleccionDeTonadaCelta();
    // EN EL ZORTZIKO SUENA LA TONADA VASCA, NO LA DEL BANCO (2026-11-06, sonda en el momento de escribir el clip): el idioma
    // (celta-idiom, «EL ZORTZIKO TIENE SU TONADA») sustituye la tonada irlandesa por la de tonada-de-zortziko, y la flauta
    // ya doblaba esa; la armonía seguía armonizando Cooley's en corcheas de reel mientras sonaba la vasca (solo el 6 % de
    // las notas que veía eran las que sonaban). Se armoniza la que suena, con la misma llamada que el idioma.
    const rejillaVasca = window.ZORTZIKO_58 !== false && typeof window.celtaMeter === 'function' && window.celtaMeter() === '5/8'
      && typeof window.celtaMeter.tonadaDeZortziko === 'function' ? window.celtaMeter : null;
    if (rejillaVasca) {
      const tonicaVasca = Number(state.autoComposerPhraseRoot) || 62;
      // El compás que llega es el local de la ventana del arreglo; la tonada vasca se cuenta por el musical, como el lead.
      const compasMusical = window.UtilesDeClipMidi.compasMusicalDelClip({ startBar: Math.max(0, Math.round(Number(compasAbsoluto) || 0)) });
      const vasca = rejillaVasca.tonadaDeZortziko(compasMusical, 1, SPB,
        typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null,
        tonicaVasca, (pitch, paso, pasos) => ({ pitch, paso, pasos }));
      if (Array.isArray(vasca) && vasca.length) {
        resultado = vasca.map((nota) => ({ semis: Math.round(Number(nota.pitch)) - tonicaVasca, paso: Math.round(Number(nota.paso)) % SPB, dur: Math.max(1, Math.round(Number(nota.pasos) || 1)) }));
        notasPorCompasDeTonada.set(clave, resultado);
        return resultado;
      }
    }
    if (eleccion && eleccion.tonadaDeSet(0)) {
      const vueltasPorSet = Number.isFinite(Number(window.CELTA_VUELTAS_POR_SET)) ? Math.max(0, Math.round(Number(window.CELTA_VUELTAS_POR_SET))) : 2;
      const desde = compasDelSet * SPB;
      let indiceSet = 0; let inicioSet = 0;
      let secuencia = secuenciaDeTonadaCelta(eleccion.tonadaDeSet(0), SPB);
      const largoDelSet = () => (vueltasPorSet > 0 ? secuencia.tuneSteps * vueltasPorSet : Infinity);
      while (inicioSet + largoDelSet() <= desde && indiceSet < 400) {
        inicioSet += largoDelSet(); indiceSet += 1;
        secuencia = secuenciaDeTonadaCelta(eleccion.tonadaDeSet(indiceSet) || eleccion.tonadaDeSet(0), SPB);
      }
      const base = inicioSet + Math.floor((desde - inicioSet) / secuencia.tuneSteps) * secuencia.tuneSteps;
      resultado = secuencia.seq
        .filter((nota) => base + nota.start >= desde && base + nota.start < desde + SPB)
        .map((nota) => ({ semis: nota.semis, paso: base + nota.start - desde, dur: Math.min(nota.dur, desde + SPB - (base + nota.start)) }));
    }
    notasPorCompasDeTonada.set(clave, resultado);
    return resultado;
  }
  function triadaSobre(raiz, intervalos) {
    const clases = [...new Set(intervalos.map((intervalo) => ((intervalo % 12) + 12) % 12))].sort((a, b) => a - b);
    const indice = clases.indexOf(((raiz % 12) + 12) % 12);
    if (indice < 0) return [raiz, raiz + 4, raiz + 7].map((altura) => ((altura % 12) + 12) % 12);
    return [0, 2, 4].map((salto) => clases[(indice + salto) % clases.length]);
  }
  function acordeDeLaTonada(genero, compasAbsoluto, acordeDeLaProgresion) {
    if (window.CELTA_ACORDES_DE_LA_TONADA === false || window.CelticTuneBank === undefined) return null;
    if (!/^(celtic|celta)$/.test(String(genero || '').toLowerCase())) return null;
    if (!Number.isFinite(acordeDeLaProgresion)) return null;
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    if (!Array.isArray(intervalos) || intervalos.length < 7) return null;
    // EL CIERRE DE FRASE ES DE LA CADENCIA (2026-11-06): con la tonada vasca armonizada, el compás de cadencia tomaba el
    // acorde que mejor cubría sus notas y ninguna frase del zortziko cerraba en I (lector cadencia: 0/12). Ahí manda la
    // progresión, como en una sesión: el acompañante cierra en la tónica aunque la melodía acabe en la 3.ª o la 5.ª.
    const arcoDelCompas = typeof window.getSharedPhraseArc === 'function' ? window.getSharedPhraseArc(compasAbsoluto) : null;
    if (arcoDelCompas && arcoDelCompas.role === 'cadence') return null;
    const notas = notasDeLaTonadaEnCompas(compasAbsoluto);
    if (!notas || notas.length < 2) return null;
    const peso = (nota) => nota.dur * (nota.paso % 4 === 0 ? 2 : 1);
    const total = notas.reduce((suma, nota) => suma + peso(nota), 0);
    const cubre = (triada) => notas.reduce((suma, nota) => suma + (triada.includes(((nota.semis % 12) + 12) % 12) ? peso(nota) : 0), 0);
    const propio = cubre(triadaSobre(acordeDeLaProgresion, intervalos));
    let mejor = null; let mejorCobertura = -1;
    for (const raiz of new Set(intervalos.map((intervalo) => ((intervalo % 12) + 12) % 12))) {
      const triada = triadaSobre(raiz, intervalos);
      if (((triada[2] - triada[0] + 12) % 12) !== 7) continue;   // sin la disminuida: no es acorde de sesión
      const cobertura = cubre(triada);
      if (cobertura > mejorCobertura) { mejor = ((raiz % 12) + 12) % 12; mejorCobertura = cobertura; }
    }
    if (mejor === null || mejorCobertura - propio < MARGEN_PARA_CAMBIAR_EL_ACORDE * total) return null;
    // Mismo registro que el de la progresión (el bVII es −2, no +10): el bajo no salta de octava.
    const salto = ((mejor - acordeDeLaProgresion) % 12 + 18) % 12 - 6;
    return acordeDeLaProgresion + salto;
  }

  // UN REGISTRO PARA TODA LA TONADA (2026-11-16, oído en gavotte: "entre frases a veces se rompe la
  // melodía"). Los pliegues de registro —el del fiddle en celta-idiom y el del atril, este desde varios
  // sitios— decidían la octava CLIP A CLIP por la mediana de cada uno: medido, la parte A sonaba en Mi5 dos
  // compases y en Mi4 los dos siguientes, y el techo plegaba solo las notas altas dentro de la frase. Aquí la
  // tonada ENTERA se coloca una vez (de octava completa si cabe en el violín; nota a nota solo lo que no
  // quepa) y su mediana se la lleva el pliegue del fiddle; el del atril no la toca (esTonadaIntacta).
  function registroDeLaTonadaEntera(secuencia, tonica) {
    const techoFiddleTonada = Number.isFinite(Number(window.CELTA_TUNE_FIDDLE_CEIL)) ? Number(window.CELTA_TUNE_FIDDLE_CEIL) : 88;
    const semisDeLaTonada = secuencia.map((evento) => Number(evento.semis) || 0);
    const masAguda = tonica + Math.max(...semisDeLaTonada);
    const masGrave = tonica + Math.min(...semisDeLaTonada);
    let octavaQueCabe = 0;
    while (masAguda + octavaQueCabe > techoFiddleTonada && masGrave + octavaQueCabe - 12 >= 55) octavaQueCabe -= 12;
    while (masGrave + octavaQueCabe < 55 && masAguda + octavaQueCabe + 12 <= techoFiddleTonada) octavaQueCabe += 12;
    const alturaEnTonada = (semis) => {
      let altura = tonica + octavaQueCabe + semis;
      while (altura > techoFiddleTonada) altura -= 12;   // sin chillidos sobre E6
      while (altura < 55) altura += 12;                  // sin caer bajo G3 (registro del fiddle)
      return altura;
    };
    const alturas = semisDeLaTonada.map(alturaEnTonada).sort((a, b) => a - b);
    return { alturaEnTonada, medianaDeLaTonada: alturas[Math.floor(alturas.length / 2)] };
  }

  // TONADA CELTA REAL (07-21): en vez del n-gram (grados plausibles nota a nota, sin
  // forma), tocar un TUNE tradicional entero con su estructura A-A-B-B (celtic-tune-bank).
  // Es la cura de fondo a "no suena como debería / le falta algo": una MELODÍA compuesta
  // reconocible, no una sucesión estadística. Solo lead de celta.
  function generarTonadaCeltaReal(midiClip, contexto) {
    const { clip, trackLower, keyShiftForClip, traceComposition } = contexto;
    // El sello de tonada real lo pone ESTA pasada: un clip que antes fue tonada y ahora se compone por
    // otra ruta no debe seguir protegido (ver esTonadaIntacta).
    if (midiClip) midiClip.__tuneReal = false;
    if (!window.CelticTuneBank) return false;
    if (!/^(celtic|celta)$/.test(String(state.autoComposerGenre || '').toLowerCase())) return false;
    if (!/(lead|solo|melody)/.test(trackLower)) return false;
    const eleccion = eleccionDeTonadaCelta();
    if (!eleccion) return false;
    const { tonadaDeSet } = eleccion;
    if (!tonadaDeSet(0)) return false;
    // Tónica base en el registro cálido del fiddle (D4≈62); el pliegue de registro
    // posterior (aplicarPliegueRegistroLead) reencaja lo que se salga.
    let tonica = (Number(state.autoComposerPhraseRoot) || 62) + (Number(keyShiftForClip) || 0);
    while (tonica > 66) tonica -= 12;
    while (tonica < 54) tonica += 12;
    const SPB = window.STEPS || 16;
    const genBars = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const clipSteps = genBars * SPB;
    // SECUENCIA COMPLETA DEL TUNE (A-A-B-B) en steps absolutos. Se despliega a lo largo de
    // TODA la canción (no se reinicia en cada clip): así el reel/jig entero se OYE con su
    // forma, y cada clip toca la porción que le toca por su posición (clip.startBar). El
    // tune se REPITE al acabar (como en una sesión, que toca el tune varias veces).
    // Tonada → pasos (6/8 al esqueleto del jig, 9/8 y 2/4 en el compás de 16): ver secuenciaDeTonadaCelta.
    const secuenciaDe = (tonada) => secuenciaDeTonadaCelta(tonada, SPB);
    // SETS DE SESIÓN (2026-09-11, referencia del usuario: "AABB tocado 2-3 veces, encadenado en sets"). Antes la
    // misma tonada sonaba toda la canción. Ahora cada tonada suena CELTA_VUELTAS_POR_SET vueltas (def 2) y el set
    // pasa a la siguiente, siempre de la misma forma y del mismo modo. Determinista por compás absoluto: cualquier
    // clip de la canción calcula el mismo set. 0 = una sola tonada toda la canción.
    const vueltasPorSet = Number.isFinite(Number(window.CELTA_VUELTAS_POR_SET))
      ? Math.max(0, Math.round(Number(window.CELTA_VUELTAS_POR_SET))) : 2;
    const inicioClip = compasEnElSetCelta(clip.startBar) * SPB;   // en el reloj del set, que no vuelve con la ventana
    const finClip = inicioClip + clipSteps;
    let indiceSet = 0;
    let inicioSet = 0;
    let tonadaActual = tonadaDeSet(0);
    let secuenciaActual = secuenciaDe(tonadaActual);
    const largoDelSet = () => (vueltasPorSet > 0 ? secuenciaActual.tuneSteps * vueltasPorSet : Infinity);
    const pasarAlSiguienteSet = () => {
      inicioSet += largoDelSet();
      indiceSet += 1;
      tonadaActual = tonadaDeSet(indiceSet) || tonadaActual;
      secuenciaActual = secuenciaDe(tonadaActual);
    };
    while (inicioSet + largoDelSet() <= inicioClip && indiceSet < 400) pasarAlSiguienteSet();
    const tune = tonadaActual;
    if (!secuenciaActual.seq.length) return false;
    const { alturaEnTonada, medianaDeLaTonada } = registroDeLaTonadaEntera(secuenciaActual.seq, tonica);
    const notas = [];
    let base = inicioSet + Math.floor((inicioClip - inicioSet) / secuenciaActual.tuneSteps) * secuenciaActual.tuneSteps;
    let vueltasRecorridas = 0;
    while (base < finClip && vueltasRecorridas < 64) {
      vueltasRecorridas += 1;
      if (base >= inicioSet + largoDelSet()) {   // el clip cruza a la tonada siguiente del set
        pasarAlSiguienteSet();
        base = inicioSet;
        continue;
      }
      for (const n of secuenciaActual.seq) {
        const gStart = base + n.start;
        if (gStart >= inicioClip && gStart < finClip) {
          const durReal = Math.max(1, Math.min(n.dur, finClip - gStart));
          // PLIEGUE DE REGISTRO DEL FIDDLE (07-24, eval:bandmelody agudo=96=C7 = chillón/imposible en
          // violín): la tonada real usa grados 8-14 (+octava) y saltos de octava → sin clamp caía fuera
          // del rango TOCABLE del violín (G3=55 a E6=88) y sonaba "chillón/desafinado". Aquí faltaba el
          // pliegue que el comentario de arriba prometía. Plegamos octava a octava dentro del rango; el
          // techo E6 conserva los picos que "llegan" sin pasarse. Knob: window.CELTA_TUNE_FIDDLE_CEIL.
          const pitch = alturaEnTonada(n.semis);   // techo E6 y suelo G3, con la octava de la tonada entera
          const notaDeTonada = typeof createMidiNote === 'function'
            ? createMidiNote(pitch, gStart - inicioClip, durReal, 92)
            : { pitch, startStep: gStart - inicioClip, durationSteps: durReal, velocity: 92, selected: false };
          if (n.roll) notaDeTonada.__rollSugerido = true;   // el `~` del ABC: celta-idiom lo toca como roll
          notas.push(notaDeTonada);
        }
      }
      base += secuenciaActual.tuneSteps;
    }
    // Menos de tres notas no es una tonada de baile y el clip se compone por otra ruta… salvo en el aire (2026-12-25): su
    // cadencia ES una nota tenida de dos compases, y el clip que solo traía esa nota se rellenaba con el n-gram.
    if (notas.length < (elAireVaALaMitad() ? 1 : 3)) return false;
    // EL AIRE DEL FIDDLER (2026-08-12, oído: "el leader de celta se acelera un montón
    // mientras la base es lenta… ¿no respiran las melodías?"). Medido: 184-189 onsets con
    // CERO huecos ≥ un pulso en toda la ventana — la tonada encadenada nota a nota sin un
    // solo respiro, y con las semicorcheas de adorno era una metralleta. Un fiddler real
    // levanta el arco al final de cada frase: cada 4 compases se CALLA el último medio
    // pulso (steps 14-15) y la nota que llegaba hasta ahí se recorta seco — el hueco ES la
    // respiración. La anacrusa del compás siguiente no se toca.
    // Knob: window.CELTA_RESPIRA = false.
    // …SALVO EN LA TONADA DE SESIÓN (2026-09-11): el recorte se inventó para las tonadas escritas a mano, que no
    // respiraban. Las de thesession ya traen sus cierres de frase (las negras y blancas de cadencia); recortarles
    // la última corchea cada 4 compases quitaba notas de la melodía real.
    const tonadaDeSesion = Array.isArray(tune.vuelta) && true;
    if (window.CELTA_RESPIRA !== false && !tonadaDeSesion && Array.isArray(notas) && notas.length > 8) {
      const SPB_AIRE = window.STEPS || 16;
      const conAire = [];
      // La frase se cuenta en compases ABSOLUTOS (clip.startBar + bar relativo): los clips
      // del lead celta son de 2 compases y el bar relativo nunca llegaba a %4==3.
      const barBaseAire = Math.round(Number(clip.startBar) || 0);
      // MEDIO PULSO NO SE OYE COMO RESPIRAR (2026-08-22). El aire existía —el arco se
      // levantaba en los steps 14-15 cada 4 compases— pero era tan corto que no llegaba al
      // oído: medido con prisa-del-lead-por-fase, la pausa MÁXIMA del lead celta dentro del
      // compás era de 2,6 pasos y el 0,0 % de los compases quedaba mudo, en las siete fases;
      // arabic, con el mismo 0 % de compases mudos, respiraba con pausas de 5 a 6,6 y por eso
      // no da sensación de metralleta. Dos pasos de silencio a 120 bpm son 250 ms: menos que
      // el hueco entre dos notas de la propia corriente de corcheas.
      // El silencio pasa a UNA NEGRA (4 pasos, del 12 al 16) y —esto es lo que lo convierte
      // en respiración y no en un bache— la última nota que sobrevive se ESTIRA hasta el
      // borde del silencio: el fiddler tiende la nota de cierre y ahí levanta el arco.
      // La corriente de corcheas de los otros tres compases no se toca: es el reel y es lo
      // que suena bien. Knobs: CELTA_RESPIRA=false lo apaga; CELTA_AIRE_PASOS (def 4) mide
      // el silencio en pasos, por si el oído pide más o menos.
      const pasosDeAire = Number.isFinite(Number(window.CELTA_AIRE_PASOS))
        ? Math.max(1, Math.min(8, Math.round(Number(window.CELTA_AIRE_PASOS)))) : 4;
      const inicioDelSilencio = SPB_AIRE - pasosDeAire;
      // La tonada va en corcheas (una nota cada 2 pasos), así que "estirar la última" no
      // estiraba nada: la última nota antes del hueco arranca justo 2 pasos antes y estirarla
      // hasta el borde la dejaba igual, en su corchea de siempre. Para que exista una nota de
      // CIERRE hay que fundir la última corchea con la anterior — una nota menos, el doble de
      // valor. Por eso el corte empieza una corchea antes del silencio y la superviviente se
      // tiende sobre las dos: negra de cadencia + negra de silencio, que es como cierra una
      // parte de reel.
      const PASOS_CORCHEA = 2;
      const inicioDelCierre = Math.max(0, inicioDelSilencio - PASOS_CORCHEA);
      let ultimaAntesDelAire = null;      // la nota de cierre: se estira hasta el silencio
      for (const nAire of notas) {
        const stA = Number(nAire.startStep) || 0;
        const barA = Math.floor(stA / SPB_AIRE);
        const barAbsA = barBaseAire + barA;
        const esCompasDeCierre = (barAbsA % 4 === 3);
        if (esCompasDeCierre && (stA % SPB_AIRE) >= inicioDelCierre) continue;   // el arco se levanta
        const finFraseA = esCompasDeCierre ? (barA * SPB_AIRE + inicioDelCierre) : -1;
        if (finFraseA > 0 && stA < finFraseA && stA + (Number(nAire.durationSteps) || 1) > finFraseA) {
          nAire.durationSteps = Math.max(1, finFraseA - stA);
        }
        if (finFraseA > 0 && stA < finFraseA) ultimaAntesDelAire = { nota: nAire, finFrase: finFraseA };
        conAire.push(nAire);
      }
      // La nota de cierre se tiende hasta el borde del silencio. Sin esto, cortar más pronto
      // solo adelanta el hueco: la frase seguiría acabando en una corchea seca y el aire
      // sonaría a que el lead se queda sin material, no a que respira.
      if (ultimaAntesDelAire) {
        const { nota, finFrase } = ultimaAntesDelAire;
        const inicio = Number(nota.startStep) || 0;
        // Se tiende hasta el inicio del SILENCIO (no del corte): ahí es donde el arco se
        // levanta de verdad, y de paso absorbe la corchea que se acaba de quitar.
        const bordeDelSilencio = finFrase + PASOS_CORCHEA;
        nota.durationSteps = Math.max(Number(nota.durationSteps) || 1, bordeDelSilencio - inicio);
      }
      midiClip.notes = conAire.length >= 4 ? conAire : notas;
    } else {
      midiClip.notes = notas;
    }
    midiClip.length = clipSteps;
    midiClip.__tuneReal = true;   // que applyCeltaIdiom NO lo pise, solo lo ornamente
    // ESTILO DE FIDDLE (07-21, "el violín no toca como un violinista"): pasar el tune por
    // la expresión celta (ornamentos cut/roll/grace, ligado, dinámica, lift) — lo que
    // separa "notas rectas" de "un fiddler tocando". applyCeltaIdiom respeta __tuneReal.
    if (typeof window.applyCeltaIdiom === 'function') {
      try {
        window.applyCeltaIdiom(midiClip, {
          genre: state.autoComposerGenre,
          recipe: window.UtilesDeClipMidi.recetaVivaDeCancion().name,
          stepsPerBar: SPB,
          seed: (Number(clip.startBar) || 0) * 7 + genBars * 3,
          barIndex: Math.max(0, Math.round(Number(clip.startBar) || 0)),
          medianaDeLaTonada,
        });
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
    }
    // EL PLIEGUE QUE ESTA FUNCIÓN DABA POR HECHO (2026-08-16). Arriba dice, palabra por
    // palabra, "el pliegue de registro posterior (aplicarPliegueRegistroLead) reencaja lo
    // que se salga" — y nunca lo llamaba: hace `return true` antes, igual que hacía el banco
    // de frases hasta ayer. Resultado, cazado en el quienSono del usuario: el violín tocando
    // la nota 84 (C6) una y otra vez, que es el TOPE DURO global del compositor. Golpear ese
    // tope en bucle es la firma de que el techo del instrumento no se aplica: el violín
    // tiene 79 (G5) en las dos tablas de registro, "donde el arco aún canta sin chillar".
    // El pliegue va DESPUÉS del idioma celta a propósito: los ornamentos (cut, roll, grace)
    // añaden notas por encima de la melodía, así que plegar antes dejaría fuera justo las
    // que más chillan.
    if (trackLower) {
      const bancoTonada = window.UtilesDeClipMidi.bancoEfectivoDePista(trackLower);
      if (bancoTonada) {
        window.UtilesDeClipMidi.aplicarPliegueRegistroLead(midiClip, {
          trackInstrumentBankForFold: bancoTonada,
          trackIdParaRegistro: trackLower,
        });
      }
    }
    // DOBLES CUERDAS TAMBIÉN EN LA TONADA REAL (2026-09-11): DESPUÉS del pliegue, porque un golpe de dos notas deja
    // de ser "línea monofónica" y el pliegue movería la melodía golpe a golpe en vez de entera. La raíz de cada
    // compás, la del acorde del arreglo.
    // …Y MEDIDAS, SALEN PERDIENDO (2026-09-12, oído artificial, polca celta, semillas 7 y 21 contra el mismo render
    // con ellas): limpio/sucio +0,17 y +0,18 y bello/frío +0,15 y +0,16 AL QUITARLAS, con el par "fiddle real vs
    // MIDI" plano o mejor sin ellas. El bordón cae en los pulsos, justo donde ya están el bajo y el bombo, y
    // emborrona la banda que sostiene la melodía. Quedan detrás del knob, en false por defecto.
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: 'CelticTuneReal:' + String(tune.name || tune.nombre || '?'), role: 'lead' });
    return true;
  }

  // ¿ESTE CLIP ES UNA TONADA REAL (o su segunda voz) QUE NADIE DEBE REESCRIBIR? (2026-11-16, oído en gavotte:
  // "a veces desafina, entre frases se rompe la melodía"). Medido con una trampa en cada nota del clip (quién
  // cambia un pitch, con su pila): tras tocar la tonada, los pases genéricos de banda la reescribían —el arco de
  // frase recortaba la cola de cada frase, la cadencia de periodo cambiaba la última nota, el paso del solista
  // metía notas de paso, la aspereza emocional aproximaciones cromáticas, la sección que vuelve pegaba un compás
  // de OTRA vuelta y el pliegue del atril la partía en octavas clip a clip—. Nacieron para dar forma a melodías
  // generadas; una tonada de sesión ya la trae. La flauta de SegundaVozCelta se escribe contra ella y va igual.
  // …Y LA MELODÍA ESCRITA SOBRE LOS ACORDES DE SU CARA (2026-12-25, cinematic batalla y asombro): espiado, el contorno emocional
  // plegaba la 8.ª del asombro (32 puntos de saltos menos en 31 clips) y el paso del solista rellenaba la 5.ª de la fanfarria.
  function esTonadaIntacta(midiClip) {
    return Boolean(midiClip && (midiClip.__tuneReal === true || midiClip.__segundaDeTonada === true || midiClip.__melodiaConSuForma === true));
  }

  // LA VOZ SOLA NO LLEVA BAJO (2026-12-25, sean-nós: su carta, «voz sola sin acompañamiento»). La cara que declara una
  // banda de una sola voz (`banda: ['lead']`) calla sus capas melódicas con el plan de capas, pero ese veto no alcanza al
  // contrabajo (lo mismo que le pasó a Asia, AsiaIdioma.sinBajo). Vacía el clip del bajo; devuelve true si lo hizo.
  function sinBajoEnLaVozSola(midiClip, traceComposition) {
    if (!midiClip || !/^(celtic|celta)$/.test(String(state.autoComposerGenre || '').toLowerCase())) return false;
    const bandaDeLaCara = window.UtilesDeClipMidi.recetaVivaDeCancion().banda;
    if (!Array.isArray(bandaDeLaCara) || bandaDeLaCara.length !== 1 || bandaDeLaCara[0] !== 'lead') return false;
    midiClip.notes = [];
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    if (typeof traceComposition === 'function') traceComposition({ generator: 'CeltaVozSola', role: 'bass-muted' });
    return true;
  }

  // LA FRASE ENTERA AL REGISTRO DEL BANCO (2026-12-28, lector registro-del-banco: 139/305 notas de la flauta del
  // zortziko y 61/288 de la del fandango bajo su banco). El unísono se plegaba nota a nota a 60-84, el registro
  // de la travesera, y la flauta dulce de estas caras empieza en el Do5: las notas de 60 a 71 las subía después el
  // sampler, una a una. Cuando el banco no llega a ese suelo (SegundaVozCelta.registroDe), la tonada del clip —la
  // frase de 8 compases— se sube o se queda ENTERA en la octava en que más notas le caben en la ventana del banco,
  // como el whistle que toca la tonada del violín en su octava; solo lo que no cabe ni así se pliega.
  function unisonoEnElBanco(pista, notasDeLaFrase) {
    const registroDeLaVoz = window.SegundaVozCelta && typeof window.SegundaVozCelta.registroDe === 'function'
      ? window.SegundaVozCelta.registroDe(pista) : null;
    const registroDelBanco = registroDeLaVoz && registroDeLaVoz.delBanco ? registroDeLaVoz : null;
    const sueloDelUnisono = registroDelBanco ? registroDelBanco.suelo : 60;
    const techoDelUnisono = registroDelBanco ? registroDelBanco.techo : 84;
    const octavaDeLaFrase = registroDelBanco ? octavaDondeCabeLaFrase(notasDeLaFrase, sueloDelUnisono, techoDelUnisono) : 0;
    return { registroDeLaVoz, sueloDelUnisono, techoDelUnisono, octavaDeLaFrase };
  }

  // La octava (0, +12, −12 o +24) en la que más notas de la frase caben entre suelo y techo: la tonada se mueve ENTERA,
  // como el whistle que toca la del violín en su octava (ver el unísono del viento en generarConjuntoCelta).
  function octavaDondeCabeLaFrase(notasDeLaFrase, suelo, techo) {
    let mejorCuenta = -1;
    let mejorOctava = 0;
    for (const candidata of [0, 12, -12, 24]) {
      const cuantasCaben = notasDeLaFrase.filter((nota) => {
        const altura = (Number(nota && nota.pitch) || 60) + candidata;
        return altura >= suelo && altura <= techo;
      }).length;
      if (cuantasCaben > mejorCuenta) { mejorCuenta = cuantasCaben; mejorOctava = candidata; }
    }
    return mejorOctava;
  }

  // EL CONTRABAJO DE LA PISTA DE CUERDA ES EL BORDÓN, NO UN SEGUNDO BAJO (2026-12-28, censo de 6 canciones, lector
  // fallos-silenciosos: ROL-AJENO en celtic.strings, zortziko, 122 compases). Ocho caras ponen `double-bass` en `strings`
  // —la paleta por cara: «`strings` el bordón (cello, contrabajo, viola)»— y el enrutador, al ver «bass» en el nombre del
  // banco, dejaba de tratarla como voz de la sesión y le escribía una línea de BassLineGen: medido en el zortziko, 120 de
  // 124 compases con dos bajos a la vez (el de la pista `bass` y este), con la misma figura solo en 27. Es el fallo del
  // banjo-jig del 11-10 (timbres-hermanos), que allí se cortó solo para el banco heredado. La pista sigue siendo la
  // cuerda de la sesión: bordón grave en los aires y callada en la danza, como el chelo y la viola de las demás caras.
  function elContrabajoEsElBordon(pista, instrumento) {
    return /^(celtic|celta)$/.test(String(state.autoComposerGenre || '').toLowerCase())
      && String(pista || '').toLowerCase() === 'strings' && /double-bass|contrabass/.test(String(instrumento || '').toLowerCase());
  }

  window.CeltaDeClip = {
    sinBajoEnLaVozSola,
    elContrabajoEsElBordon,
    esTonadaIntacta,
    elAireVaALaMitad,
    acordeDeLaTonada,
    generarConjunto: generarConjuntoCelta,
    generarTonadaReal: generarTonadaCeltaReal,
    aplicarDoblesCuerdasFiddle,
  };
})();
