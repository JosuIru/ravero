// Ancla el LEAD de banda al ACORDE del compás. El lead lo compone SymbolicComposer con melodía
// propia (no dobla el riff, por diseño) → a veces sus notas LARGAS/fuertes caen en tensiones que
// chocan con la armonía del acompañamiento y la canción suena "cada uno por su lado". Aquí llevamos
// SOLO las notas ESTRUCTURALES (largas o en pulso fuerte) a la nota de acorde más cercana → el lead
// "aterriza" con la banda en los puntos que el oído usa para juzgar el encaje, SIN tocar el
// movimiento melódico rápido (las corcheas de paso se respetan = la melodía sigue siendo melodía).
//
// Nudge máximo ±2 semitonos: si una nota estructural está LEJOS del acorde es color intencional
// (apoyatura, nota añadida) → se deja. Tríada DIATÓNICA (3ª mayor o menor correcta según el grado
// del acorde en la escala viva), así un IIm en mayor ancla a su 3ª menor, no a una mayor errónea.
//
// Flags: window.BAND_LEAD_ANCHOR (default ON), window.BAND_LEAD_ANCHOR_NUDGE (semitonos, 1-3, def 2).
(function () {
  // Clases de altura (mod 12) de la tríada del acorde construido sobre chordRoot en la escala viva.
  function chordTonePitchClasses(chordRoot, tonic, scale) {
    // DOMINANTE SECUNDARIA: las notas de acorde son las del dom7 cromático (3ª MAYOR), no las
    // apiladas de la escala — si no, el ancla empujaría la melodía a la 3ª menor diatónica
    // contra la mayor del comping: una 9ª menor, el peor choque vertical que hay.
    if (typeof window.calidadForzadaDeAcorde === 'function' && window.calidadForzadaDeAcorde(chordRoot) === 'dom7') {
      return new Set([0, 4, 7, 10].map((semitono) => (((chordRoot + semitono) % 12) + 12) % 12));
    }
    const rel = ((((Math.round(chordRoot - tonic)) % 12) + 12) % 12);
    let idx = -1;
    for (let i = 0; i < scale.length; i += 1) {
      if (((((scale[i]) % 12) + 12) % 12) === rel) { idx = i; break; }
    }
    const pitchClasses = new Set();
    if (idx >= 0) {
      // Tríada diatónica: grado + su 3ª + su 5ª APILADAS EN LA ESCALA (intervalos correctos por grado).
      for (let salto = 0; salto <= 4; salto += 2) {
        const intervalo = scale[(idx + salto) % scale.length];
        pitchClasses.add(((((tonic + intervalo) % 12) + 12) % 12));
      }
    } else {
      // Raíz fuera de la escala (acorde prestado/cromático): tríada mayor por defecto sobre la raíz.
      [0, 4, 7].forEach((semitono) => pitchClasses.add((((chordRoot + semitono) % 12) + 12) % 12));
    }
    return pitchClasses;
  }

  function anchorBandLeadToChord(midiClip, opts) {
    const options = opts || {};
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const rootsPerBar = options.chordRootPerBar;
    const scale = options.scaleIntervals;
    if (!Array.isArray(rootsPerBar) || !rootsPerBar.length) return;
    if (!Array.isArray(scale) || !scale.length) return;
    const tonic = Number(options.tonic);
    if (!Number.isFinite(tonic)) return;
    const stepsPerBar = Number(options.stepsPerBar) || 16;
    const maxNudge = Number.isFinite(Number(window.BAND_LEAD_ANCHOR_NUDGE))
      ? Math.max(1, Math.min(3, Math.round(Number(window.BAND_LEAD_ANCHOR_NUDGE)))) : 2;
    const pulsoMedio = Math.floor(stepsPerBar / 2);
    // En la línea de blancas que camina, el acorde manda solo en el 1 (ver OrchestralMelodyGenerator.lineaDeBlancasQueCamina).
    const lineaDeBlancasQueCamina = Boolean(window.OrchestralMelodyGenerator?.lineaDeBlancasQueCamina?.(options.genre));

    for (let i = 0; i < midiClip.notes.length; i += 1) {
      const nota = midiClip.notes[i];
      const dur = Number(nota.durationSteps) || 1;
      const step = Number(nota.startStep) || 0;
      const posEnCompas = (((step % stepsPerBar) + stepsPerBar) % stepsPerBar);
      // ESTRUCTURAL = nota larga (≥ media negra-con-puntillo en rejilla de 16) o en pulso fuerte
      // (inicio de compás o mitad). El resto (corcheas de paso, adornos) se respeta tal cual.
      const esEstructural = lineaDeBlancasQueCamina ? posEnCompas === 0 : (dur >= 6 || posEnCompas === 0 || posEnCompas === pulsoMedio);
      if (!esEstructural) continue;
      const compas = Math.floor(step / stepsPerBar);
      const chordRoot = Number(rootsPerBar[Math.min(compas, rootsPerBar.length - 1)]);
      if (!Number.isFinite(chordRoot)) continue;
      const tonos = chordTonePitchClasses(chordRoot, tonic, scale);
      const pitch = Math.round(Number(nota.pitch) || 60);
      const claseAltura = (((pitch % 12) + 12) % 12);
      if (tonos.has(claseAltura)) continue;          // ya es nota del acorde → no tocar
      if (lineaDeBlancasQueCamina && window.OrchestralMelodyGenerator.esApoyaturaDeLaLinea(options.genre, pitch,
        [midiClip.notes[i - 1], midiClip.notes[i + 1]], (clase) => tonos.has(clase))) continue;
      // Busca la nota de acorde más cercana dentro del nudge; empata hacia abajo (resolución natural).
      let mejorDesplazamiento = null;
      let mejorDistancia = 99;
      for (let d = -maxNudge; d <= maxNudge; d += 1) {
        const candidato = ((((claseAltura + d) % 12) + 12) % 12);
        if (tonos.has(candidato) && Math.abs(d) < mejorDistancia) {
          mejorDesplazamiento = d;
          mejorDistancia = Math.abs(d);
        }
      }
      if (mejorDesplazamiento !== null && mejorDesplazamiento !== 0) {
        nota.pitch = pitch + mejorDesplazamiento;
      }
    }
  }

  window.anchorBandLeadToChord = anchorBandLeadToChord;
})();
