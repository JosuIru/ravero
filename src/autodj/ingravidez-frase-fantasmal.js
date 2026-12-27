/**
 * INGRAVIDEZ · LA FRASE FANTASMAL — la voz que recuerda lo que ya sonó
 * ============================================================================
 * EXTRAÍDO de `refresh-managed-clip-midi.js` el 2026-09-14 (no reescrito: el cuerpo es el
 * mismo, línea por línea). El monolito iba por 15.608 líneas —×5 en dos meses— y
 * `AUDITORIA-MONOLITO-app-js.md` ya había dibujado el criterio: trocear por
 * RESPONSABILIDAD, y los candidatos naturales son los generadores por familia. Ingravidez
 * es el primero porque era el más grande (≈1.000 líneas) y el más aislado: de todo el
 * scope de aquella IIFE solo necesitaba tres ayudantes, y ninguna de sus funciones llama a
 * otra familia. Sale en DOS archivos y no en uno porque `check:tamano` no deja nacer a
 * nadie con más de 800 líneas — y tenía razón.
 *
 * LOS TRES AYUDANTES que se quedaron en el monolito llegan por `window.UtilesDeClipMidi`:
 * la semilla estable de variante, el acorde diatónico y la pregunta de si la escala tiene
 * tercera menor. Se resuelven en el momento de la llamada, así que el orden de los
 * `<script>` da igual.
 *
 * `traceComposition` NO es uno de esos ayudantes: viene dentro del `contexto` que pasa
 * quien llama, igual que antes.
 */
(function() {
  'use strict';

  // EL RESPIRO DE INGRAVIDEZ (2026-12-26, juez de caras: SIN-RESPIRO en cuatro de sus cinco caras, valle al 66 % de la frase más
  // llena). Sin batería y sin plan de capas, lo único que hace subir o bajar la canción es la voz, y en el break cantaba igual
  // que siempre (5 notas por compás; en el pico, 3,6). Quitarla dejaría compases mudos —debajo solo hay algún acorde suelto—:
  // se queda en sus apoyos, una nota por medio compás, tenida hasta la siguiente. Ni sueño ni órbita: tienen su propio respiro.
  // La cara de voz escasa (`vozEnSusApoyos`, nocturno: su carta, de media a dos notas por compás; cantaba cuatro) canta una nota
  // tenida por compás toda la canción; en la subida y el pico, su tema escrito va a dos (periodo-del-solista.js).
  function vozEnSusApoyos(notas, clip, pasosPorCompas) {
    if (!Array.isArray(notas) || notas.length < 3 || typeof window.getAutoComposerPhaseAtBar !== 'function') return notas;
    if (window.isIngravidezSleepMode?.() || window.isIngravidezOrbitaMode?.()) return notas;
    const inicioDelClip = Number(clip && clip.startBar) || 0;
    const esDelBreak = (nota) => String((window.getAutoComposerPhaseAtBar(inicioDelClip + Math.floor(nota.startStep / pasosPorCompas)) || {}).key || '') === 'break';
    const vozEscasa = (window.state?.autoComposerSongRecipe || {}).vozEnSusApoyos === true;
    const seAligera = (nota) => vozEscasa || esDelBreak(nota);
    const tramoDeApoyo = vozEscasa ? pasosPorCompas : pasosPorCompas / 2;
    const enOrden = notas.slice().sort((una, otra) => una.startStep - otra.startStep);
    const tramosConVoz = new Set();
    const quedan = enOrden.filter((nota) => {
      if (!seAligera(nota)) return true;
      const tramo = Math.floor(nota.startStep / tramoDeApoyo);
      if (tramosConVoz.has(tramo)) return false;
      tramosConVoz.add(tramo);
      return true;
    });
    quedan.forEach((nota, indice) => {
      if (!seAligera(nota)) return;
      const hastaLaSiguiente = (quedan[indice + 1] ? quedan[indice + 1].startStep : nota.startStep + tramoDeApoyo) - nota.startStep;
      nota.durationSteps = Math.max(nota.durationSteps, Math.min(pasosPorCompas, hastaLaSiguiente));
    });
    return quedan;
  }

  function generarFraseFantasmalIngravidez(midiClip, contexto) {
    const { clip, trackId, trackLower, chordRootForClip, chordRootPerBarForClip, keyShiftForClip, traceComposition } = contexto;
    const SPB = window.STEPS || 16;
    const seed = window.UtilesDeClipMidi.semillaEstableDeVariante(clip, trackId);
    const clipBars = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const genBars = Math.min(clipBars, 8);
    const totalSteps = genBars * SPB;
    // VIAJE (ingravidez-journey): hacia los confines del universo la melodía se
    // RAREFICA (escala irreal) y se ADELGAZA hasta el casi-silencio — campanas
    // sueltas flotando en el vacío. En la Tierra ancestral canta plena. phase01:
    // 0=Tierra, 1=confines. Degrada a no-op fuera del viaje.
    const __viajeIngravidez = window.ingravidezJourney;
    const viajeFase = (__viajeIngravidez && __viajeIngravidez.active) ? __viajeIngravidez.phase01 : 0;
    // Hacia los confines la melodía se vuelve más ETÉREA — notas algo más sostenidas
    // y un punto más lejanas — pero SIGUE SIENDO UNA MELODÍA (no se trocea). El "vacío"
    // lo dan el espacio/reverb/lejanía, NO quitar la línea: conserva TODAS las notas
    // para que tenga sentido y "lleve a algún sitio".
    const velarHaciaElVacio = (notas) => {
      if (viajeFase < 0.05 || !Array.isArray(notas) || !notas.length) return notas;
      const factorVelocidad = 1 - 0.18 * viajeFase;     // apenas más lejana
      const sumaDuracion = Math.round(viajeFase * 1.5);  // más sostenida (sin trocear)
      for (const nota of notas) {
        nota.velocity = Math.max(24, Math.round((Number(nota.velocity) || 60) * factorVelocidad));
        nota.durationSteps = (Number(nota.durationSteps) || 1) + sumaDuracion;
      }
      return notas;
    };
    // CELTA: ornamentos "cut/roll" — LA seña reconocible del fraseo celta (whistle/
    // fiddle/gaita irlandeses). A ~38% de las notas largas les antepone una nota de
    // GRACIA fugaz (1 step) un tono arriba, robando el primer step de la nota; en
    // algunas, también una abajo después (roll). El pitch exacto no es crítico: la
    // gracia es tan rápida que el oído la lee como adorno, no como melodía.
    // EL ARCO NO ADORNA CON OTRA ARCADA (2026-09-09, oído: "violines o violas de celta hay veces
    // que suenan extraños según la forma de tocar"). MEDIDO con
    // `node scripts/eval/celta-adornos-en-arco.js`: el 37,7 % de las notas del lead celta son de
    // UN paso (151 ms a 99 BPM) porque el cut/roll se escribe como notas de gracia, y el sample
    // de violín tarda 177 ms en hablar (el cello 221; la travesera, 35). O sea: en un banco de
    // ARCO la nota de adorno se acaba ANTES de que el sample llegue a sonar — solo se oye el
    // raspado del arco, tres veces seguidas en un roll. Con flauta o gaita el mismo adorno suena
    // idiomático, y por eso "a veces": la paleta sortea violín 2 de cada 7 canciones.
    // Y es lo correcto musicalmente: un violinista hace el cut con el DEDO, sin cambiar de
    // arcada. Aquí eso se escribe como `slideFromMidi` —la inflexión rápida de altura que la voz
    // ya sabe ejecutar sobre UNA sola nota— en vez de notas nuevas. Knob de lectura:
    // ADORNO_CELTA_ARCO a false en consola vuelve al adorno por notas de gracia.
    const esBancoDeArco = () => {
      const banco = String((window.state?.channels?.[trackId]?.instrument) || '').toLowerCase();
      return /(violin|viola|cello|fiddle|contrabass|double-bass|strings)/.test(banco);
    };
    const adornarCeltaEnArco = (notas) => {
      const salida = [];
      for (let i = 0; i < notas.length; i += 1) {
        const nota = notas[i];
        const dur = Number(nota.durationSteps) || 1;
        if (dur >= 3 && ((seed + i * 5) % 100) < 34 && !Number.isFinite(Number(nota.slideFromMidi))) {
          // el cut cae DESDE arriba (dedo que se levanta); en las largas, desde abajo la mitad
          // de las veces, que es el tap del roll — la misma arcada, otra inflexión.
          const desde = (dur >= 5 && ((seed + i * 13) % 100) < 40) ? nota.pitch - 2 : nota.pitch + 2;
          nota.slideFromMidi = Math.max(45, Math.min(88, desde));
        }
        salida.push(nota);
      }
      return salida;
    };
    const adornarCelta = (notas) => {
      if (window.__ingravidezCultura !== 'celta' || !Array.isArray(notas) || !notas.length) return notas;
      if (esBancoDeArco()) return adornarCeltaEnArco(notas);
      const mkNota = (p, st, d, v) => (typeof createMidiNote === 'function'
        ? createMidiNote(Math.max(45, Math.min(88, p)), st, d, v)
        : { pitch: Math.max(45, Math.min(88, p)), startStep: st, durationSteps: d, velocity: v, selected: false });
      const salida = [];
      for (let i = 0; i < notas.length; i += 1) {
        const nota = notas[i];
        const dur = Number(nota.durationSteps) || 1;
        const inicio = Number(nota.startStep) || 0;
        const vel = Number(nota.velocity) || 60;
        if (dur >= 4 && ((seed + i * 13) % 100) < 30) {
          // ROLL: cut (arriba) + tap (abajo) + nota, contiguos = el adorno triple celta.
          salida.push(mkNota(nota.pitch + 2, inicio, 1, Math.round(vel * 0.6)));
          salida.push(mkNota(nota.pitch - 2, inicio + 1, 1, Math.round(vel * 0.5)));
          nota.startStep = inicio + 2;
          nota.durationSteps = dur - 2;
          salida.push(nota);
        } else if (dur >= 3 && ((seed + i * 5) % 100) < 34) {
          // CUT simple: una gracia fugaz un tono arriba antes de la nota.
          salida.push(mkNota(nota.pitch + 2, inicio, 1, Math.round(vel * 0.6)));
          nota.startStep = inicio + 1;
          nota.durationSteps = dur - 1;
          salida.push(nota);
        } else {
          salida.push(nota);
        }
      }
      return salida;
    };
    // ESPACIO: pocos clips en silencio (~4%, antes ~12%). El usuario quiere las
    // melodías MÁS CONTINUADAS y largas → casi siempre hay canto, el espacio lo
    // dan las pausas internas y la reverb, no clips mudos enteros.
    // …EXCEPTO EN SUEÑO (07-12 "más espacios semivacíos, menos densidad — así es
    // imposible dormir"): ahí el semivacío ES la cuna → ~32% de clips melódicos
    // enteros en silencio, y el resto RALEADO (ver ralearParaDormir abajo).
    const modoSuenoFantasmal = typeof window.isIngravidezSleepMode === 'function'
      && window.isIngravidezSleepMode();
    // NOCHE PROFUNDA (08-24, reloj de pared): pasados SUENO_MINUTOS (def 45) el lead
    // deja de cantar SIEMPRE — solo queda la cuna (rama de abajo, forzada a 'deep'),
    // el colchón y la respiración binaural. Dormido no se escucha: se descansa.
    const nocheProfunda = modoSuenoFantasmal
      && typeof window.suenoNocheProfunda === 'function' && window.suenoNocheProfunda();
    // ── LA NANA RECORDADA (2026-10-12, nana-recordada.js): en sueño, ~1 de cada 5-6 tramos de la canción es
    // una nana de dominio público en el modo de la casa, medio borrada y SIN ralear —la frase larga que el
    // usuario pidió en julio—, repartida entre los clips del tramo. Solo los primeros minutos de sueño.
    if (modoSuenoFantasmal && window.NanaRecordada) {
      const pasosEscalaNana = (typeof window.buildAutoComposerScaleSteps === 'function')
        ? window.buildAutoComposerScaleSteps(state.autoComposerScale || 'aeolian') : null;
      const nana = window.NanaRecordada.escribir({ compasDelClip: Number(clip && clip.startBar) || 0, pasosDelClip: totalSteps, pasosEscala: pasosEscalaNana,
        // La tónica de la CANCIÓN, no la del acorde del clip: la nana cruza clips y no puede cambiar de tono a mitad.
        tonica: (Number(state.autoComposerPhraseRoot) || Number(chordRootForClip) || 60) + (Number(keyShiftForClip) || 0) });
      if (nana) {
        midiClip.notes = velarHaciaElVacio(nana.notas);
        midiClip.length = totalSteps;
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "GhostPhrase", role: "lead", meta: "nana#" + nana.id });
        return true;
      }
    }
    // Clips mudos de sueño: un tercio, salvo en LA ENTRADA, que empieza con uno de cada ocho.
    // …y en el sueño profundo, el doble (2026-12-17): el raleo de abajo no toca los clips de tres notas o menos, que en
    // sueño son muchos; medido, raleando solo, la fase profunda bajaba de 197 a 161 notas. El silencio entero sí respira.
    const etapaDelClipMudo = typeof window.getIngravidezSleepMotion === 'function'
      ? String((window.getIngravidezSleepMotion(Number(clip && clip.startBar) || 0) || {}).stage || '') : '';
    const clipsMudosDeSueno = Math.round((8 - 5 * (window.RelojDeSueno ? window.RelojDeSueno.entrada() : 0)) * (etapaDelClipMudo === 'deep' ? 2 : 1));
    if (nocheProfunda || seed % 25 < (modoSuenoFantasmal ? clipsMudosDeSueno : 1)) {
      if (modoSuenoFantasmal) {
        const motion = (typeof window.getIngravidezSleepMotion === 'function')
          ? window.getIngravidezSleepMotion(Number(clip && clip.startBar) || 0)
          : { stage: 'light', breath: 1, droneDegree: 0, shade: 0 };
        const stage = nocheProfunda ? 'deep' : String(motion.stage || 'light');
        const mk = (p, st, d, v) => (typeof createMidiNote === 'function'
          ? createMidiNote(p, st, d, v)
          : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
        let cradlePitch = (Number(chordRootForClip) || Number(state.autoComposerPhraseRoot) || 48)
          + Number(motion.droneDegree || 0);
        while (cradlePitch > 62) cradlePitch -= 12;
        while (cradlePitch < 38) cradlePitch += 12;
        const warmThird = cradlePitch + (/dorian|aeolian|minor|phrygian/.test(String(state.autoComposerScale || '').toLowerCase()) ? 3 : 4);
        const baseVel = stage === 'deep' ? 24 : (stage === 'rem' ? 32 : 29);
        const longDur = Math.max(SPB * 2, totalSteps - 1);
        midiClip.notes = [
          mk(cradlePitch, 0, longDur, Math.round(baseVel * Number(motion.breath || 1))),
        ];
        if (stage !== 'deep' && totalSteps >= SPB * 2) {
          midiClip.notes.push(mk(Math.max(38, Math.min(67, warmThird)), SPB, Math.max(SPB, totalSteps - SPB - 1), Math.max(18, baseVel - 8)));
        }
        midiClip.length = totalSteps;
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "SleepCradle", role: "sleep-cradle", meta: stage });
        return true;
      }
      midiClip.notes = [];
      midiClip.length = totalSteps;
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "GhostPhrase", role: "lead", meta: "silencio" });
      return true;
    }
    // SUEÑO — RALEO (07-12): la línea desarrollada charla demasiado para dormir
    // (medido: lead 433 notas, arpa 275 en un clip). Sobrevive ~40% de las notas
    // — las ANCLAS de cabeza de tiempo primero — alargadas para sostenerse en el
    // hueco y un punto más lejanas; el resto es AIRE. Determinista por clip.
    // Knob: window.SUENO_DENSITY (0.1..1, def 0.4; 1 = sin ralear).
    const ralearParaDormir = (notas) => {
      if (!modoSuenoFantasmal || !Array.isArray(notas) || notas.length <= 3) return notas;
      const knobDensidad = Number(window.SUENO_DENSITY);
      // LA ENTRADA: la melodía empieza presente (0,7) y se retira al 0,4 en los primeros 15 minutos.
      const entrada = window.RelojDeSueno ? window.RelojDeSueno.entrada() : 0;
      // EL SUEÑO PROFUNDO, CON LA MITAD (2026-12-17, crítica de sueño): la densidad salía solo del reloj de la noche y
      // era la misma en las cuatro fases —medido 2,5 notas por compás en la profunda y en la ligera—. La receta promete
      // «notas contadas que se derriten»: en la fase profunda sobrevive la mitad.
      const etapa = typeof window.getIngravidezSleepMotion === 'function'
        ? String((window.getIngravidezSleepMotion(Number(clip && clip.startBar) || 0) || {}).stage || '') : '';
      const factorDeLaEtapa = etapa === 'deep' ? 0.5 : 1;
      const densidad = Number.isFinite(knobDensidad) ? Math.max(0.1, Math.min(1, knobDensidad)) : (0.4 + 0.3 * entrada) * factorDeLaEtapa;
      if (densidad >= 1) return notas;
      const supervivientes = [];
      for (let i = 0; i < notas.length; i += 1) {
        const nota = notas[i];
        const enCabeza = (((Number(nota.startStep) || 0) % 8) === 0); // ancla de medio compás
        const dado = ((seed + i * 31) % 100) / 100;
        if (dado < densidad * (enCabeza ? 1.7 : 0.75)) {
          nota.durationSteps = (Number(nota.durationSteps) || 1) + 2; // se sostiene en el hueco
          nota.velocity = Math.max(20, Math.round((Number(nota.velocity) || 60) * 0.85));
          supervivientes.push(nota);
        }
      }
      return supervivientes.length >= 2 ? supervivientes : notas.slice(0, 3);
    };
    // ── RECUERDO DE VERDAD (2026-08-23): la aparición cita el corpus de palimpsesto ──
    // La dirección de ingravidez dice "apariciones de lo humano antiguo, no arreglos".
    // Hasta hoy se inventaban cada vez. Ahora ~1 de cada 4 clips con canto trae un
    // motivo REAL de la biblioteca de palimpsesto (localStorage: sobrevive sesiones),
    // erosionado según su salud — algo que el oyente ya oyó en otra sesión, medio
    // borrado. Ingravidez solo LEE (ver recordarParaOtroGenero): no sana ni corrige
    // ni guarda. Cae a la aparición inventada si no hay biblioteca. Lleva el mismo
    // traje fantasmal (velado, raleo de sueño).
    if (((seed % 100) < 25)
        && window.PalimpsestoCorpus && typeof window.PalimpsestoCorpus.recordarParaOtroGenero === 'function') {
      const pasosEscalaRecuerdo = (typeof window.buildAutoComposerScaleSteps === 'function')
        ? window.buildAutoComposerScaleSteps(state.autoComposerScale || 'aeolian')
        : [0, 2, 3, 5, 7, 8, 10];
      let tonicaRecuerdo = (Number(chordRootForClip) || Number(state.autoComposerPhraseRoot) || 60)
        + (Number(keyShiftForClip) || 0);
      while (tonicaRecuerdo > 72) tonicaRecuerdo -= 12;
      while (tonicaRecuerdo < 55) tonicaRecuerdo += 12;
      const recuerdo = window.PalimpsestoCorpus.recordarParaOtroGenero({
        pasosEscala: pasosEscalaRecuerdo, tonica: tonicaRecuerdo, clipSteps: totalSteps, semilla: seed,
      });
      if (recuerdo && Array.isArray(recuerdo.notas) && recuerdo.notas.length >= 2) {
        // Campana de presencia de la aparición: emerge, canta, se aleja — y más lejana
        // que en su género natal (es un recuerdo, no el lead).
        const n = recuerdo.notas.length;
        recuerdo.notas.forEach((nota, i) => {
          const campana = 0.55 + 0.45 * Math.sin(Math.PI * (i + 0.5) / n);
          nota.velocity = Math.max(24, Math.min(78, Math.round(nota.velocity * 0.8 * campana)));
          nota.durationSteps = (Number(nota.durationSteps) || 1) + 1;   // más sostenida, menos ataque
        });
        midiClip.notes = velarHaciaElVacio(ralearParaDormir(recuerdo.notas));
        midiClip.length = totalSteps;
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "GhostPhrase", role: "lead", meta: "recuerdo#" + recuerdo.id + (recuerdo.firma ? "(firma)" : "") });
        return true;
      }
    }
    // ── LA LLAMADA DE LA FAMILIA (08-24): ~7% de clips con canto dicen el motivo de
    // familia (tónica-quinta-octava-quinta, ver INGRAVIDEZ_MOTIVO_FAMILIA) — cuatro
    // notas largas que suben y se quedan flotando. La misma seña que el sonar de
    // órbita canta como quinta→tónica: quien escuche a los tres hijos la reconoce.
    if (Array.isArray(window.INGRAVIDEZ_MOTIVO_FAMILIA) && (seed % 100) >= 25 && (seed % 100) < 32) {
      let tonicaFamilia = (Number(chordRootForClip) || Number(state.autoComposerPhraseRoot) || 60)
        + (Number(keyShiftForClip) || 0);
      while (tonicaFamilia > 67) tonicaFamilia -= 12;
      while (tonicaFamilia < 50) tonicaFamilia += 12;
      const mkF = (p, st, d, v) => (typeof createMidiNote === 'function'
        ? createMidiNote(p, st, d, v)
        : { pitch: p, startStep: st, durationSteps: d, velocity: v, selected: false });
      const pasoEntre = Math.max(3, Math.floor(totalSteps / 6));
      const velocidadesCampana = [46, 62, 70, 40];   // emerge, canta, culmina, se aleja
      const notasFamilia = window.INGRAVIDEZ_MOTIVO_FAMILIA.map((semitono, i) => mkF(
        tonicaFamilia + semitono,
        i * pasoEntre + (i === 3 ? 1 : 0),           // la vuelta a la quinta respira un step
        pasoEntre + (i === 3 ? Math.min(totalSteps, pasoEntre * 2) : 0),  // la última flota
        velocidadesCampana[i]));
      midiClip.notes = velarHaciaElVacio(ralearParaDormir(notasFamilia));
      midiClip.length = totalSteps;
      if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
      midiClip.modifiedAt = Date.now();
      traceComposition({ generator: "GhostPhrase", role: "lead", meta: "familia" });
      return true;
    }
    // ── MELODÍA DEL BUEN COMPOSITOR + TRAJE FANTASMAL ───────────────────────────
    // El motivo bespoke de abajo sonaba REPETITIVO ("dos acordes que se repiten") y
    // "sin estilo" / "muy plano". Lo que el usuario pide: melodías DESARROLLADAS como
    // los otros compositores (n-gram) PERO fantasmales/dub. Así que generamos la línea
    // con el MISMO compositor que el resto de géneros y le ponemos el traje encima:
    // registro cálido, dinámica que se ACERCA y se ALEJA (campana), notas largas
    // (legato/sostén), y huecos expresivos ("se para y continúa"). El "eco" es
    // ESPACIAL (reverb/delay del canal), no una 2ª voz. Si el compositor no produce,
    // cae al motivo bespoke de abajo.
    if (window.SymbolicComposer && typeof window.SymbolicComposer.generateMelodyForClip === 'function') {
      let baseMelody = null;
      try {
        if (typeof window.SymbolicComposer.beginSyncCycle === 'function') {
          window.SymbolicComposer.beginSyncCycle(`ghost:${trackId}:${Date.now()}`);
        }
        // CULTURA ANCESTRAL POR CANCIÓN (sigue la escala viva que ya rota por canción):
        // cada canción COMETE a una cultura y usa su IDIOMA, no solo su escala. Fase 1:
        // la ÁRABE se enruta al motor MAQAM real (taqsim + 2ª aumentada + microtonos) =
        // el idioma árabe AUTÉNTICO y reconocible, en vez del genérico 'ancestral'.
        const escalaActiva = String(state.autoComposerScale || '').toLowerCase();
        const esCulturaArabe = /arab|hijaz|bayati|saba|maqam|kurd/.test(escalaActiva)
          && window.MaqamMelodyGenerator
          && (typeof window.MaqamMelodyGenerator.isReady !== 'function' || window.MaqamMelodyGenerator.isReady())
          && window.MaqamTuning;
        const generoMelodia = esCulturaArabe ? 'arabic' : 'ingravidez';
        // CELTA: los modos dórico/mixolidio son LA tonalidad de la música celta
        // (irlandesa/escocesa). No cambia de generador, pero marca la cultura para
        // aplicarle los ORNAMENTOS celtas (cuts/rolls) abajo.
        const esCulturaCelta = !esCulturaArabe && /dorian|mixolydian/.test(escalaActiva);
        window.__ingravidezCultura = esCulturaArabe ? 'arabe' : (esCulturaCelta ? 'celta' : 'ancestral');
        baseMelody = window.SymbolicComposer.generateMelodyForClip(clip, {
          keyRootMidi: (Number(state.autoComposerPhraseRoot) || 48) + keyShiftForClip,
          chordRootMidi: chordRootForClip,
          chordRootMidiPerBar: chordRootPerBarForClip,
          // ÁRABE → 'arabic' (motor maqam); el resto → 'ingravidez' (orchestral ancestral).
          genre: generoMelodia,
          section: String(state.autoComposerMacroPhase || ''),
          // La escala VIVA (rotación étnica: arabic/hungarian/japanese/modal) ya da
          // el color ancestral que "lleva lejos". El viaje NO la toca: la melodía debe
          // tener SENTIDO/dirección en TODO el trayecto (wholetone la dejaba sin rumbo).
          scaleName: state.autoComposerScale,
        });
      } catch (_e) { baseMelody = null; }
      // El compositor simbólico escribe el clip ENTERO y esta frase solo vive en sus primeros genBars (≤ 8):
      // lo que pasa de ahí cae fuera del largo del clip y suena en el compás del siguiente (2026-09-11, barrido
      // de fichas: ingravidez con 15 notas del lead hasta 128 pasos más allá de su clip). Se recorta al tramo.
      const spanDeLaFrase = Math.max(1, genBars * SPB);
      const baseNotes = baseMelody && Array.isArray(baseMelody.notes)
        ? baseMelody.notes.filter((n) => (Number(n && n.startStep) || 0) < spanDeLaFrase)
        : null;
      if (baseNotes && baseNotes.length >= 4) {
        const span = spanDeLaFrase;
        // ÉPICA: registro AMPLIO (C3–C6) — la melodía puede SOARING alto en los
        // clímax en vez de quedar plegada a una octava; clímax cinematográficos en
        // los modos medievales (dorio/eolio) = el "épico" pedido.
        const fase = String(state.autoComposerMacroPhase || '').toLowerCase();
        const enClimaxEpico = /peak|drop|chorus|climax|build/.test(fase);
        // MODO SUEÑO (duelo): registro contenido y gesto DESCENDENTE (el suspiro),
        // en vez del soaring épico. Ver ingravidez-sleep-mode.js.
        const enDuelo = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode());
        for (const n of baseNotes) {
          while (n.pitch > 86) n.pitch -= 12;
          while (n.pitch < 48) n.pitch += 12;
          const prog = Math.max(0, Math.min(1, (Number(n.startStep) || 0) / span));
          // RECORRIDO + EMOCIÓN: el caller comprime la línea a ~una octava (voice-leading
          // pega cada nota a la más cercana). ARCO REGISTRAL: la frase TREPA al registro
          // alto en su clímax y CAE (gran arco emocional, "sube y baja"). Preserva la
          // escala (desplaza octavas enteras); el salto de octava en la transición es
          // EXPRESIVO, no un error. Doble lóbulo (sin de 1.5 ciclos) → sube, baja, vuelve.
          const arco = enDuelo
            ? -Math.round(Math.max(0, prog - 0.15) * 1.2) // nace arriba y CAE ~1 octava al final (lamento)
            : Math.round(Math.sin(prog * Math.PI * 1.5) * 1.35); // -1..+1 octavas
          n.pitch = n.pitch + arco * 12;
          if (enDuelo) {
            // Registro más GRAVE/oscuro (luto): baja una octava y contén a un rango
            // bajo (G2–A4; techo 74→69, oído 2026-07-10 "menos notas agudas").
            n.pitch -= 12;
            while (n.pitch > 69) n.pitch -= 12;
            while (n.pitch < 43) n.pitch += 12;
          } else {
            while (n.pitch > 88) n.pitch -= 12;
            while (n.pitch < 45) n.pitch += 12;
            // En clímax, EMPUJAR la melodía a la octava alta (soaring épico) — NO en duelo
            if (enClimaxEpico && n.pitch < 64) n.pitch += 12;
          }
          // CAMPANA de presencia + plenitud épica: lejos → primer plano GRANDE → lejos
          const campana = Math.sin(prog * Math.PI);
          // VIAJE: techo de dinámica CONTENIDO — en ingravidez ningún clímax debe
          // saltar y asustar (rompía el flote). Swell suave, no golpe.
          const techo = enClimaxEpico ? 94 : 84;
          n.velocity = Math.max(26, Math.min(techo, Math.round(48 + campana * 44)));
          // notas más LARGAS (sostén/legato etéreo y épico)
          n.durationSteps = Math.max(2, (Number(n.durationSteps) || 1) + 1);
        }
        // HUECOS EXPRESIVOS ("se para de repente, luego continúa"): quitar ~1 de cada
        // 5 notas, NUNCA la frase entera — deja respirar sin volverse silencio.
        // MÁS MELÓDICA: antes quitaba 1 de cada 5 notas (la línea se picoteaba y
        // perdía sentido). Ahora 1 de cada 8 → respira, pero la melodía CANTA continua.
        const conHuecos = baseNotes.filter((n, i) => ((seed + i * 7) % 8) !== 0);
        let notasDuelo = conHuecos.length >= 3 ? conHuecos : baseNotes;
        const aplicarSuenoMotif = (notas) => {
          if (!enDuelo || !Array.isArray(notas) || notas.length < 3) return notas;
          const motion = (typeof window.getIngravidezSleepMotion === 'function')
            ? window.getIngravidezSleepMotion(Number(clip && clip.startBar) || 0)
            : { breath: 1, motifShift: 0, shade: 0 };
          const sleepStage = String(motion.stage || 'light');
          const sleepDensity = Number.isFinite(Number(motion.density)) ? Number(motion.density) : 0.7;
          const sleepMelt = Number.isFinite(Number(motion.melt)) ? Number(motion.melt) : 0.3;
          const out = [];
          for (let i = 0; i < notas.length; i += 1) {
            const nota = notas[i];
            if (!nota || !Number.isFinite(Number(nota.pitch))) continue;
            const inicio = Number(nota.startStep) || 0;
            // Sueno no necesita muchas notas: conserva las largas y una de cada dos
            // notas cortas, dejando una linea reconocible y sin apelotonar el mix.
            const dur0 = Math.max(1, Number(nota.durationSteps) || 1);
            if (dur0 < 3 && ((i % 2 === 1) || sleepStage === 'deep')) continue;
            if (sleepStage === 'deep' && ((i + Math.floor(inicio / SPB)) % 3 === 1)) continue;
            if (sleepStage !== 'rem' && ((i * 17 + Math.floor(inicio)) % 100) > sleepDensity * 100) continue;
            const copia = (typeof createMidiNote === 'function')
              ? createMidiNote(nota.pitch, inicio, dur0, Number(nota.velocity) || 56)
              : { pitch: nota.pitch, startStep: inicio, durationSteps: dur0, velocity: Number(nota.velocity) || 56 };
            const frase = Math.floor(inicio / (SPB * 2));
            const shift = (frase % 2 === 1) ? Number(motion.motifShift || 0) : 0;
            let pitch = Number(copia.pitch) + shift;
            while (pitch > 74) pitch -= 12;
            while (pitch < 43) pitch += 12;
            copia.pitch = pitch;
            const stageVelMul = sleepStage === 'deep' ? 0.82 : (sleepStage === 'rem' ? 0.94 : 0.9);
            copia.velocity = Math.max(18, Math.min(56, Math.round((Number(copia.velocity) || 52) * Number(motion.breath || 1) * stageVelMul)));
            copia.durationSteps = Math.max(3, Math.min(18, dur0 + Math.round(sleepMelt * 4) + (Number(motion.shade || 0) === 1 ? 1 : 0)));
            out.push(copia);
          }
          return out.length >= 3 ? out : notas;
        };
        // MODO SUEÑO (duelo): APOYATURAS DESCENDENTES (el "suspiro"/llanto). A ~45% de
        // las notas largas se les antepone una nota de gracia un SEMITONO arriba que
        // roba 1 step del ataque y resuelve CAYENDO a la nota objetivo — el gesto
        // melódico del lamento. No a todas: el suspiro pierde fuerza si es constante.
        // Ver src/audio/ingravidez-sleep-mode.js.
        if (enDuelo && typeof createMidiNote === 'function') {
          // Apoyatura DIATÓNICA: sube al siguiente grado de la escala (no un semitono
          // cromático) → el suspiro suena consonante y sereno, melancólico SIN tensión
          // que desvele. Para dormir, no para conmover.
          const scaleSteps = (typeof window.buildAutoComposerScaleSteps === 'function')
            ? window.buildAutoComposerScaleSteps(state.autoComposerScale || 'aeolian')
            : [0, 2, 3, 5, 7, 8, 10];
          const rootPc = ((((Number(state.autoComposerPhraseRoot) || 48) % 12) + 12) % 12);
          const gradoSuperior = (pitch) => {
            for (let s = 1; s <= 3; s += 1) {
              if (scaleSteps.includes(((((pitch + s) - rootPc) % 12) + 12) % 12)) return pitch + s;
            }
            return pitch + 2;
          };
          const conApoyaturas = [];
          for (let i = 0; i < notasDuelo.length; i += 1) {
            const nota = notasDuelo[i];
            const dur = Number(nota.durationSteps) || 1;
            const motionAp = (typeof window.getIngravidezSleepMotion === 'function')
              ? window.getIngravidezSleepMotion(Number(clip && clip.startBar) || 0)
              : null;
            const stageAp = String(motionAp && motionAp.stage || 'light');
            const apThreshold = stageAp === 'deep' ? 2 : (stageAp === 'rem' ? 5 : 3);
            if (dur >= 3 && ((seed + i * 5) % 10) < apThreshold) {
              const graceDur = 1;
              const graceVel = Math.max(18, Math.round((Number(nota.velocity) || 60) * (stageAp === 'deep' ? 0.52 : 0.62)));
              const gracePitch = Math.min(96, gradoSuperior(Number(nota.pitch) || 60)); // grado diatónico superior
              conApoyaturas.push(createMidiNote(gracePitch, nota.startStep, graceDur, graceVel));
              conApoyaturas.push(createMidiNote(nota.pitch, nota.startStep + graceDur, Math.max(1, dur - graceDur), nota.velocity));
            } else {
              conApoyaturas.push(nota);
            }
          }
          notasDuelo = conApoyaturas;
        }
        midiClip.notes = vozEnSusApoyos(adornarCelta(velarHaciaElVacio(ralearParaDormir(aplicarSuenoMotif(notasDuelo)))), clip, SPB);
        midiClip.length = span;
        if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
        midiClip.modifiedAt = Date.now();
        traceComposition({ generator: "GhostComposer", role: "lead", meta: "ingravidez-composer" });
        return true;
      }
    }
    // MODOS: mitad MEDIEVALES (dorio/frigio/eolio/mixolidio — el color de lo
    // antiguo: "melodías míticas, medievales, espirituales") y mitad etéreos
    // (lydian/wholetone/japanese — lo espectral luminoso). Cada clip elige por su
    // seed: las apariciones llegan de épocas distintas.
    // EVOLUCIÓN POR LA CANCIÓN (como el arco taqsim de arabic, adaptado):
    // el MOTIVO es FIJO por canción (semilla de canción, no de clip) y se
    // DESARROLLA según el progreso: exposición grave → desarrollo → clímax
    // pleno → disolución. Cada clip toca el capítulo que le corresponde.
    const semillaCancion = (Number(state.autoComposerSongStartStep) || 0) + 7919;
    // CAPÍTULO por FASE MACRO declarada (la aritmética de bars se rompía con el
    // loop de la ventana → todo caía en "exposición" y no se notaba desarrollo).
    const faseMacro = String(state.autoComposerMacroPhase || 'build').toLowerCase();
    const progresoCancion = /intro|seed/.test(faseMacro) ? 0.1
      : (/build|verse|groove/.test(faseMacro) ? 0.45
        : (/peak|drop|chorus|climax/.test(faseMacro) ? 0.72
          : (/break|bridge/.test(faseMacro) ? 0.5
            : (/outro|end|cool/.test(faseMacro) ? 0.92 : 0.45))));
    // CONTINUIDAD DEL VIAJE: cursor melódico GLOBAL por canción. Cada clip toca
    // EL CAPÍTULO SIGUIENTE de la melodía (vuelta global A→A'→B→A''→B'→coda y
    // el grado donde quedó la frase anterior), en vez de reiniciar la canción
    // entera en cada clip de 2 compases ("dos compases sueltos que no llevan a
    // ningún lado"). La melodía CAMINA por la canción.
    // El capítulo se deriva del BAR del clip (posición en el TIEMPO): el compás N
    // toca SIEMPRE el capítulo consecutivo al del compás N-2, aunque la
    // regeneración llegue desordenada. (El cursor por orden de generación
    // asignaba capítulos desordenados → "trozos sueltos".)
    const clipBarPos = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const capituloPos = Math.floor(clipBarPos / 2); // un capítulo cada 2 compases
    // CAPÍTULO según el progreso de la canción (el arco del taqsim):
    // exposición (0-0.25): motivo desnudo, grave, suave
    // desarrollo (0.25-0.6): se expande — transposición, más vueltas
    // clímax (0.6-0.85): versión plena con ornamentos, arriba
    // disolución (0.85-1): fragmentos cayendo, rallentando
    const enExposicion = progresoCancion < 0.25;
    const enDesarrollo = progresoCancion >= 0.25 && progresoCancion < 0.6;
    const enClimax = progresoCancion >= 0.6 && progresoCancion < 0.85;
    const enDisolucion = progresoCancion >= 0.85;
    const transposicionCapitulo = enExposicion ? 0 : (enDesarrollo ? ((seed >>> 3) % 2) + 1 : (enClimax ? 3 : -2));
    const registroCapitulo = enClimax ? 7 : (enDisolucion ? -5 : 0); // semitonos de desplazamiento
    const velCapitulo = enExposicion ? -14 : (enDesarrollo ? 0 : (enClimax ? 10 : -20));
    // SESGO MEDIEVAL ("más canciones tipo medieval"): los 4 modos antiguos
    // duplicados → ~70% de las canciones caen en carácter medieval.
    const MODOS = [
      [0, 2, 3, 5, 7, 9, 10],   // dorio (el canto antiguo)
      [0, 2, 3, 5, 7, 9, 10],   // dorio ×2
      [0, 1, 3, 5, 7, 8, 10],   // frigio (lo oscuro místico)
      [0, 1, 3, 5, 7, 8, 10],   // frigio ×2
      [0, 2, 3, 5, 7, 8, 10],   // eolio (la balada medieval)
      [0, 2, 3, 5, 7, 8, 10],   // eolio ×2
      [0, 2, 4, 5, 7, 9, 10],   // mixolidio (la gaita)
      [0, 2, 4, 5, 7, 9, 10],   // mixolidio ×2
      [0, 2, 4, 6, 7, 9, 11],   // lydian (lo luminoso)
      [0, 2, 4, 6, 8, 10],      // wholetone (lo irreal)
      [0, 1, 5, 7, 8],          // japanese (lo lejano)
    ];
    // OJO: >>> (sin signo) — con seed > 2^31, `>>` da negativo → MODOS[-n] = undefined
    // IDIOMA POR VOZ — "que cada instrumento suene a canciones de ese instrumento":
    // gaita: mixolidio + legato total | arpa: resonancia + arpegios + LEJANA |
    // flautas: frases con respiración (el aliento) | cello: arco lento, frases largas
    const vozLead = String(state.autoComposerSessionLeadBank || '');
    const esGaita = /bagpipe|gaita/.test(vozLead);
    const esArpa = /harp/.test(vozLead);
    const esFlauta = /flute|recorder|transverse/.test(vozLead);
    const esCello = /cello|violin|viola/.test(vozLead);
    const esc = esGaita ? [0, 2, 4, 5, 7, 9, 10] : (MODOS[(semillaCancion >>> 4) % MODOS.length] || MODOS[0]);
    // ORGANUM DESACTIVADO: la 2ª voz paralela sonaba a "DOS FLAUTAS" (justo lo que
    // el usuario NO quiere). La melodía es MONÓDICA — una sola flauta. El "eco" es
    // ESPACIAL (delay/reverb del canal), no una segunda voz compuesta.
    const esOrganum = false;
    // SABOR FOLK por canción: SOLO el lilt rítmico vasco (puntillo) se mantiene —
    // es ritmo de una sola voz. Los adornos de cut/meend (notas de gracia) se quitan
    // porque eran una 2ª voz breve = "dos flautas" + clusters feos.
    const TRADICIONES = ['neutra', 'neutra', 'neutra', 'celta', 'india', 'vasca'];
    const tradicion = TRADICIONES[(semillaCancion >>> 11) % TRADICIONES.length];
    const esVasca = tradicion === 'vasca';
    // REGISTRO CÁLIDO: una octava abajo (C4-C5). En el agudo limpio el arpa
    // sonaba a "piano muy agudo"/caja de música — el cuerpo del arpa vive abajo.
    let tonica = chordRootForClip;
    while (tonica > 60) tonica -= 12;
    while (tonica < 48) tonica += 12;
    const mkG = (p, st, d, v) => (typeof createMidiNote === 'function'
      ? createMidiNote(Math.max(43, Math.min(79, p)), st, d, v)
      : { pitch: Math.max(43, Math.min(79, p)), startStep: st, durationSteps: d, velocity: v, selected: false });
    const ghostNotes = [];
    // LA APARICIÓN: una melodía de canción de verdad que EMERGE de lejos, llega
    // a PRIMER PLANO cantando, y SE ALEJA disolviéndose entre ecos. Estructura
    // de canción (motivo A repetido con variaciones, A A' B A'') sobre una
    // campana de presencia (lejos → cerca → lejos).
    const seRompe = (seed >> 3) % 7 === 0; // pocas (1/7) se rompen en seco: más continuas
    // MOTIVO LARGO: 6-9 grados (motivo más extenso → frases más largas, pedido)
    const motivoLen = 6 + ((semillaCancion >> 6) % 4); // 6-9 notas
    const motivoGrados = [];
    const motivoDurs = [];
    // DIRECCIÓN del viaje: cada capítulo arranca 1 grado más arriba que el
    // anterior (deriva ascendente audible hacia el clímax; baja en disolución)
    const derivaCapitulo = enDisolucion ? -(capituloPos % 3) : (capituloPos % 5);
    let gM = ((semillaCancion >> 2) + derivaCapitulo) % esc.length;
    for (let m = 0; m < motivoLen; m += 1) {
      motivoGrados.push(gM);
      // LILT VASCO: ritmo con puntillo (largo-corto alterno, el zortziko); el resto,
      // las duraciones variadas del motivo. (Duraciones más largas en general →
      // notas que se sostienen = melodía más continuada/legato, pedido.)
      motivoDurs.push(esVasca ? [3, 1, 2, 2][m % 4] : [2, 2, 3, 2][(semillaCancion + m * 5) % 4]);
      // CONTORNO AMPLIO Y CON MOVIMIENTO: la melodía RECORRE la escala arriba y
      // abajo de verdad (NO plana). Arco ancho — sube ~una octava en la 1ª mitad y
      // baja en la 2ª — con muchos saltos (3ª/4ª) además de los grados. Es lo que
      // hace que "suba y baje mucho por la escala" como una melodía de verdad.
      const subiendo = m < (motivoLen - 1) / 2;
      const salto = (semillaCancion + m * 5) % 3 !== 2;          // ~66% saltos
      const tam = salto ? (2 + (((semillaCancion >> m) & 1))) : 1; // saltos de 2-3 grados
      gM += (subiendo ? 1 : -1) * tam;
    }
    // SEGUNDO TEMA (B) propio — "canciones más compuestas": el contraste no es
    // el tema A transpuesto sino una melodía hermana (misma canción, otro perfil).
    const motivoBGrados = [];
    let gB = ((semillaCancion >> 9) + 2) % esc.length;
    for (let m = 0; m < motivoLen; m += 1) {
      motivoBGrados.push(gB);
      const pasoB = (semillaCancion + m * 11) % 7 === 0 ? 2 : 1;
      gB += (((semillaCancion >> ((m + 3) % 5)) & 1) ? -1 : 1) * pasoB; // dirección invertida
    }
    // FRASE = vueltas del motivo A A' B A'' ADAPTADAS al espacio real del clip
    // (los clips de 2 compases truncaban la canción → "solo dos notas").
    // IDIOMA DE ARPA: denso, con ARPEGIOS en cascada, ACORDES ROTOS y resonancia.
    const pasosPorVuelta = motivoDurs.reduce((a, b) => a + b, 0) + Math.ceil(motivoLen / 2);
    const vueltasMax = enExposicion ? 4 : (enDisolucion ? 3 : 7); // más vueltas = frases más largas
    const vueltas = seRompe ? 2 : Math.max(1, Math.min(vueltasMax, Math.floor((totalSteps - 4) / Math.max(1, pasosPorVuelta + 2))));
    const vueltaInicial = capituloPos % 6; // el capítulo que toca POR POSICIÓN
    let cursor = seed % 3; // arranque casi inmediato: el capítulo EMPALMA con el anterior
    const inicioFrase = cursor;
    const pasosFrase = Math.min(totalSteps - inicioFrase - 4, (pasosPorVuelta + 2) * vueltas + 4);
    for (let v = 0; v < vueltas && cursor < totalSteps - 4; v += 1) {
      // identidad de la vuelta en el VIAJE GLOBAL (ciclo A A' B A'' B' coda)
      const vGlobal = (vueltaInicial + v) % 6;
      const esB = vGlobal === 2 || vGlobal === 4; // B y B': el segundo tema
      const transp = transposicionCapitulo;
      for (let m = 0; m < motivoLen && cursor < totalSteps - 2; m += 1) {
        let grado = (esB ? motivoBGrados[m] : motivoGrados[m]) + transp;
        // variación en A' y A'': alguna nota se mueve un grado (la memoria imperfecta)
        if (vGlobal > 0 && !esB && (seed + vGlobal * 13 + m * 3) % 5 === 0) grado += ((seed >> m) & 1) ? 1 : -1;
        let octava = 0;
        while (grado < 0) { grado += esc.length; octava -= 1; }
        while (grado >= esc.length) { grado -= esc.length; octava += 1; }
        octava = Math.max(-1, Math.min(1, octava));
        const pitch = tonica + esc[grado] + octava * 12 + registroCapitulo + (esArpa ? -5 : 0); // arpa: 4ª abajo = dulzura
        // CAMPANA DE PRESENCIA: lejos (46) → primer plano (106) → lejos
        const progreso = Math.max(0, Math.min(1, (cursor - inicioFrase) / Math.max(1, pasosFrase)));
        const campana = Math.sin(progreso * Math.PI); // 0→1→0
        const velBase = Math.round(46 + campana * 60 + velCapitulo);
        // VIAJE: techo contenido (92) — sin saltos que asusten y rompan el flote.
        let vel = Math.max(30, Math.min(92, velBase + (((seed >> ((v + m) % 8)) & 7) - 3) * 2));
        if (esGaita) vel = Math.max(22, vel - 18);          // la GAITA, lejana (del valle)
        if (esArpa) vel = Math.min(96, vel + 8);            // el ARPA, alta y presente
        // RESONANCIA de arpa: la cuerda sigue sonando bajo la siguiente (duraciones
        // largas que se SOLAPAN — el pedal natural del arpa).
        let dur = motivoDurs[m] + 1;
        if (esCello) dur = motivoDurs[m] * 2 + 1;      // arco lento: frases el doble de largas
        if (esArpa) dur = motivoDurs[m] + 2;            // resonancia de cuerda
        const alejandose = progreso > 0.75;
        if (alejandose) dur += 1;
        // ACORDE ROTO de arpa: la primera nota de cada vuelta, ~40% de las veces,
        // se despliega raíz→3ª→5ª escalonadas (la mano abriéndose sobre las cuerdas)
        if (m === 0 && esArpa && !enExposicion && !enDisolucion && (seed + v * 11) % 5 < 3) {
          ghostNotes.push(mkG(pitch, cursor, dur + 2, vel));
          ghostNotes.push(mkG(pitch + esc[2 % esc.length], cursor + 1, dur + 1, Math.round(vel * 0.82)));
          ghostNotes.push(mkG(pitch + 7, cursor + 2, dur, Math.round(vel * 0.7)));
          cursor += 3;
        } else {
          // MONODIA LIMPIA: una sola nota (una sola flauta). Sin adornos de 2ª voz
          // ni roces cromáticos — sonaban feos / a "dos flautas". El color medieval
          // lo da el MODO (dórico/frigio/eolio...), que es consonante.
          ghostNotes.push(mkG(pitch, cursor, dur, vel));
        }
        // pausas CORTAS dentro de la vuelta (la música fluye; el espacio vive ENTRE
        // apariciones). GAITA: legato TOTAL — la caña nunca para entre notas.
        // flautas: RESPIRACIÓN cada 4-5 notas (el músico toma aire)
        const respiraFlauta = esFlauta && m > 0 && (m % (5 + (seed % 2))) === 0; // respira menos seguido
        // MÁS CONTINUO: casi sin pausas internas (antes [0,0,1,1]=50% con hueco;
        // ahora [0,0,0,1]=25%). El espacio lo dan la reverb y los huecos ENTRE
        // apariciones, no el picoteo. Gaita = legato total.
        const pausaBase = esGaita ? 0 : (respiraFlauta ? 1 : [0, 0, 0, 1][(seed + v * 3 + m * 5) % 4]);
        cursor += Math.max(1, motivoDurs[m] - (esGaita ? 0 : 1)) + pausaBase + (alejandose ? 1 : 0);
      }
      // ARPEGIO EN CASCADA al cerrar la vuelta (~35%): 4-6 notas rápidas cayendo
      // desde arriba — la firma del arpa.
      if (!seRompe && esArpa && (enDesarrollo || enClimax) && (seed + v * 17) % 20 < 11 && cursor < totalSteps - 8) {
        const cima = tonica + 12 + esc[(seed + v) % esc.length];
        const nCascada = 4 + ((seed >>> v) % 3);
        for (let k = 0; k < nCascada; k += 1) {
          const g2 = ((seed >>> 2) + (nCascada - k) * 2) % esc.length;
          const p2 = Math.max(50, cima - k * 3 - (esc.length - g2));
          ghostNotes.push(mkG(p2, cursor + k, 2, Math.max(34, 72 - k * 7)));
        }
        cursor += nCascada + 1;
      }
      // respiración corta entre vueltas
      cursor += 1 + ((seed + v) % 2);
    }
    // SEMIACABADA: si la última nota cayó en la tónica, desplazarla (tensión sin
    // resolver) el 60% de las veces — sigue siendo un sueño, no una cadencia.
    const ultima = ghostNotes[ghostNotes.length - 1];
    if (ultima && (seed % 10) < 6) {
      const pcRel = ((ultima.pitch - tonica) % 12 + 12) % 12;
      if (pcRel === 0) ultima.pitch += esc[1 % esc.length];
    }
    // (los "ecos" que pedía el usuario son ESPACIALES — reverb/delay del canal,
    // no notas añadidas; los ecos compuestos sonaban a campanitas sueltas)
    midiClip.notes = adornarCelta(velarHaciaElVacio(ralearParaDormir(ghostNotes)));
    midiClip.length = totalSteps;
    if (typeof normalizeMidiClipNotePositionsInClip === 'function') normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    traceComposition({ generator: "GhostPhrase", role: "lead", meta: (esOrganum ? "organum-" : "") + (seRompe ? "rota" : "desvanecida") });
    return true;
  }

  // UN namespace por módulo (plan antifrágil): nada de globals sueltas.
  window.FraseFantasmalIngravidez = {
    generar: generarFraseFantasmalIngravidez,
  };
})();
