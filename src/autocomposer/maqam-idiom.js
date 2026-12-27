/**
 * IDIOMA DEL MAQAM — ornamentación para árabe / indio / oriental.
 * ============================================================================
 * El motor ya les da lo difícil: la escala real con microtonos (maqam-tuning),
 * el bordón del bajo y los bancos de oud/ney/qanun. Y aun así el informe de
 * excelencia les daba 25/100 en "adornos": las notas salían RECTAS. Un maqam
 * tocado con notas rectas no suena a música árabe — suena a escala exótica.
 *
 * Lo que separa una cosa de la otra es la ornamentación, y no es la misma que
 * la celta (cut/roll, ya implementada en celta-idiom.js). Aquí:
 *
 *  1) ATAQUE DESDE ABAJO (la "apoyatura" del ney/violín): la nota estructural
 *     entra rozando el grado inferior de la escala. Es EL gesto del maqam.
 *  2) MORDENTE en notas largas: nota-superior-nota rápido, el temblor del qanun.
 *  3) PORTAMENTO corto entre notas contiguas: se marca en la nota
 *     (slideFromMidi) y lo ejecuta la voz — el mismo campo que usa el slide 303.
 *
 * SIEMPRE por grados de la ESCALA VIVA, nunca cromático: la afinación
 * microtonal la aplica maqam-tuning después, por detune, y un semitono
 * inventado aquí rompería el maqam.
 *
 * Determinista por seed (mismo compás → mismo adorno; verificable en headless).
 * Knobs: window.MAQAM_IDIOM = false · window.MAQAM_ORNAMENT_DENSITY (0..1).
 */
(function () {
  'use strict';

  const GENEROS_MAQAM = new Set(['arabic', 'indian']);
  // BALCÁNICO: primo del maqam por la vía otomana (el hicaz turco ES el hijaz árabe, y de ahí
  // salen la 2ª aumentada y el fraseo de clarinete de toda la península). Pero balkan-idiom ya
  // tiene SUS mordentes y apoyaturas, así que heredar el maqam entero le pondría doble
  // ornamentación encima — saturación, no idioma. Hereda solo lo que le falta: el PORTAMENTO,
  // el deslizamiento entre notas contiguas que es la seña del clarinete y la zurna balcánicos
  // y que ningún generador de notas produce solo.
  const GENEROS_SOLO_PORTAMENTO = new Set(['balkan', 'balkanbeats']);

  function esGeneroMaqam(genero) {
    return GENEROS_MAQAM.has(String(genero || '').toLowerCase());
  }

  function esGeneroSoloPortamento(genero) {
    return GENEROS_SOLO_PORTAMENTO.has(String(genero || '').toLowerCase());
  }

  function hash100(seed, i) {
    let h = (Math.round(seed) + 1) * 2654435761 + i * 40503;
    h = (h ^ (h >>> 13)) >>> 0;
    return h % 100;
  }

  /** Grados de la escala viva en semitonos (0..11), ordenados. */
  function gradosEscalaViva() {
    try {
      const perfil = (typeof window.getAutoComposerGenreProfile === 'function') ? window.getAutoComposerGenreProfile() : null;
      const intervalos = (typeof window.getAutoComposerScaleIntervals === 'function') ? window.getAutoComposerScaleIntervals(perfil) : null;
      if (Array.isArray(intervalos) && intervalos.length >= 5) {
        return [...new Set(intervalos.map((x) => (((x % 12) + 12) % 12)))].sort((a, b) => a - b);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "sin escala viva: se usa la de respaldo"); }
    return [0, 1, 4, 5, 7, 8, 11];   // hijaz de respaldo (la 2ª bemol es el color)
  }

  /** Vecino de arriba/abajo DENTRO de la escala (nunca un semitono inventado). */
  function vecinoEnEscala(pitch, grados, tonica, haciaArriba) {
    const rel = (((Math.round(pitch) - tonica) % 12) + 12) % 12;
    const idx = grados.indexOf(rel);
    if (idx < 0) return pitch + (haciaArriba ? 1 : -1);
    const siguiente = haciaArriba
      ? grados[(idx + 1) % grados.length]
      : grados[(idx - 1 + grados.length) % grados.length];
    let delta = siguiente - rel;
    if (haciaArriba && delta <= 0) delta += 12;
    if (!haciaArriba && delta >= 0) delta -= 12;
    return Math.round(pitch) + delta;
  }

  function crearNota(pitch, startStep, durationSteps, velocity) {
    const p = Math.max(24, Math.min(96, Math.round(pitch)));
    if (typeof window.createMidiNote === 'function') {
      return window.createMidiNote(p, startStep, durationSteps, Math.max(24, Math.round(velocity)));
    }
    return { pitch: p, startStep, durationSteps, velocity: Math.max(24, Math.round(velocity)), selected: false };
  }

  /**
   * Ornamenta un clip melódico de maqam. Muta midiClip.notes.
   * @param {Object} midiClip
   * @param {Object} opts { genre, stepsPerBar, seed, trackId }
   */
  function applyMaqamIdiom(midiClip, opts) {
    const options = opts || {};
    // Modo heredado: los primos balcánicos solo se llevan el portamento (ver arriba).
    const soloPortamento = !esGeneroMaqam(options.genre) && esGeneroSoloPortamento(options.genre);
    if (!esGeneroMaqam(options.genre) && !soloPortamento) return false;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return false;
    // El bordón y la percusión no se adornan: el adorno es de la voz que canta.
    const pista = String(options.trackId || '').toLowerCase();
    if (/^(bass|kick|snare|hihat|clap|perc|darbuka|drone)/.test(pista)) return false;

    const densidad = Number.isFinite(Number(window.MAQAM_ORNAMENT_DENSITY))
      ? Math.max(0, Math.min(1, Number(window.MAQAM_ORNAMENT_DENSITY))) : 0.28;
    const seed = Math.abs(Math.round(Number(options.seed) || 0)) % 1000;
    const grados = gradosEscalaViva();
    const st = window.state || {};
    const tonica = (Number(st.autoComposerPhraseRoot) || 48) + (Number(st.autoComposerKeyShift) || 0);

    const ordenadas = midiClip.notes
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (ordenadas.length < 2) return false;

    const salida = [];
    let ornamentadas = 0;
    for (let i = 0; i < ordenadas.length; i += 1) {
      const nota = ordenadas[i];
      const inicio = Number(nota.startStep) || 0;
      const dur = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      const pitch = Math.round(Number(nota.pitch));
      const vel = Number(nota.velocity) || 70;
      const h = hash100(seed, i);
      const umbral = Math.round(densidad * 100);

      // MORDENTE (notas largas): nota · vecino de arriba · nota. El temblor del qanun.
      if (!soloPortamento && dur >= 4 && h < umbral * 0.45) {
        const arriba = vecinoEnEscala(pitch, grados, tonica, true);
        salida.push(crearNota(pitch, inicio, 1, vel));
        salida.push(crearNota(arriba, inicio + 1, 1, vel * 0.72));
        salida.push({ ...nota, startStep: inicio + 2, durationSteps: Math.max(1, dur - 2) });
        ornamentadas += 1;
        continue;
      }
      // APOYATURA DESDE ABAJO: la nota entra rozando el grado inferior. EL gesto del maqam.
      if (!soloPortamento && dur >= 2 && h >= umbral * 0.45 && h < umbral) {
        const abajo = vecinoEnEscala(pitch, grados, tonica, false);
        salida.push(crearNota(abajo, inicio, 1, vel * 0.6));
        salida.push({ ...nota, startStep: inicio + 1, durationSteps: Math.max(1, dur - 1) });
        ornamentadas += 1;
        continue;
      }
      // PORTAMENTO: entre dos notas contiguas y cercanas, la segunda entra deslizando.
      // No añade notas: marca el campo que ya interpreta la voz (mismo que el slide 303).
      //
      // CON HASH Y DENSIDAD PROPIOS (2026-08-09). Antes competía por una franja del MISMO
      // hash que el mordente y la apoyatura —los 12 puntos que quedaban por encima del
      // umbral— y encima esa franja se sorteaba sobre TODAS las notas, cuando el portamento
      // solo puede darse en las transiciones conjuntas. Resultado medido en vivo: en árabe,
      // de 125 transiciones del lead 62 son conjuntas (la mitad) y solo 3 llevaban
      // deslizamiento; en indio, 320 conjuntas de 489 y 25 con slide. El meend, que es EL
      // gesto del maqam, salía como el adorno más raro de los tres.
      //
      // Ahora se sortea aparte, con su propio hash, y por tanto sobre las candidatas reales:
      // las notas que el mordente o la apoyatura ya se llevaron no llegan aquí (hacen
      // continue), así que no le quitan sitio a nadie. Knob MAQAM_PORTAMENTO_DENSITY.
      const siguiente = ordenadas[i + 1];
      const densidadPortamento = Number.isFinite(Number(window.MAQAM_PORTAMENTO_DENSITY))
        ? Math.max(0, Math.min(1, Number(window.MAQAM_PORTAMENTO_DENSITY)))
        : (soloPortamento ? 0.34 : 0.38);
      const hPortamento = hash100(seed, i + 977);   // independiente del reparto de arriba
      if (siguiente && dur <= 3 && hPortamento < densidadPortamento * 100) {
        const saltoSiguiente = Math.abs(Math.round(Number(siguiente.pitch)) - pitch);
        // La cara puede pedir deslizar más lejos (2026-11-08, pagoda: el erhu entra resbalando desde una tercera, que es
        // su gesto; en el maqam y el raga el meend va por grado conjunto y se queda en 3).
        const deslizHasta = Number((window.state?.autoComposerSongRecipe || {}).deslizHasta) || 3;
        if (saltoSiguiente > 0 && saltoSiguiente <= deslizHasta) {
          siguiente.slideFromMidi = pitch;
          ornamentadas += 1;
        }
      }
      salida.push(nota);
    }

    let huboCambio = false;
    if (ornamentadas) {
      midiClip.notes = salida.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
      if (typeof window.AutoDJCompositionTrace?.recordLayerEvents === 'function') {
        window.AutoDJCompositionTrace.recordLayerEvents(soloPortamento ? 'BalkanPortamento' : 'MaqamIdiom', ornamentadas, { track: pista });
      }
      huboCambio = true;
    }

    // DIRECTOR DE COMPÁS (07-30, el mismo que validó el oído en flamenco): qué ataques
    // sobreviven en cada ciclo del iqa. Corre aunque la ornamentación no haya tocado nada
    // —decidir densidad y decidir adornos son dos trabajos— y solo en los géneros de maqam
    // de verdad: los primos que solo piden portamento (balkanbeats/asiandub) no llevan iqa.
    //
    // Los acentos son los DUM del iqa vivo (arabicAcentosDelIqa), no aritmética de 4/4: en
    // maqsum el Dum cae en 0-3-6-8-11-14 y una melodía que apoya en 0-4-8-12 va a
    // contrapelo de su propia percusión. Y en TAQSIM la función devuelve null —no hay
    // ciclo— así que el director se apaga solo: el taqsim es melodía libre por definición,
    // y meterle un tope por compás sería exactamente lo contrario de su carácter.
    if (esGeneroMaqam(options.genre)
        && typeof window.aplicarDirectorDeCompas === 'function'
        && typeof window.arabicAcentosDelIqa === 'function') {
      const acentos = window.arabicAcentosDelIqa();
      if (Array.isArray(acentos) && acentos.length) {
        // EL TAAN PASA ENTERO (2026-12-26). La carrera de semicorcheas que escribe el generador de maqam es su gesto de
        // virtuoso, y el tope de seis ataques la dejaba en seis notas salteadas: medido en shaabi, de 71 compases
        // escritos con diez notas o más no llegaba ninguno. La línea de siempre sigue respirando a seis; lo que pasa
        // entero es la racha (seis semicorcheas seguidas o más), y solo en el primer y el tercer compás de cada frase
        // de cuatro: el segundo contesta y el cuarto cierra, que es donde el maqam deja el silencio.
        const primerCompasDelClip = Math.max(0, Math.round(Number(options.startBar) || 0));
        window.aplicarDirectorDeCompas.gestos?.marcarRachas(midiClip.notes, [[1, 6]], (compas) => (primerCompasDelClip + compas) % 2 === 0);
        const dirigidas = window.aplicarDirectorDeCompas(midiClip.notes, {
          acentos,
          stepsPerBar: Number(options.stepsPerBar) || window.STEPS || 16,
          startBar: options.startBar,
          seed,
          // La melodía árabe RESPIRA: el fraseo es de pregunta-respuesta con silencio en
          // medio, no una escala corrida. Seis ataques por compás es lo que deja oír el
          // adorno (el maqam vive en el mordente y el portamento, no en la cantidad).
          maxAtaques: 6,
          respiracionFinal: 4,
          // La gracia se castiga POCO: en el maqam el adorno ES la música, y quitarlo
          // deja la "escala exótica recta" que este idioma vino a arreglar.
          penalizaGracia: 4,
          penalizaFueraDeAcento: 9,
          graciaConSuNota: true,   // 12-26: el trino y el mordente van con su nota, no compiten con ella por el tope
        });
        window.aplicarDirectorDeCompas.gestos?.limpiar(midiClip.notes);
        if (dirigidas && dirigidas.length) {
          midiClip.notes = window.aplicarDirectorDeCompas?.gestos ? window.aplicarDirectorDeCompas.gestos.limpiar(dirigidas) : dirigidas;
          huboCambio = true;
        }
      }
    }
    return huboCambio;
  }

  window.applyMaqamIdiom = applyMaqamIdiom;
  window.esGeneroMaqam = esGeneroMaqam;
  window.esGeneroSoloPortamento = esGeneroSoloPortamento;
})();
