/**
 * AUTO-COMPOSER — Phrase Evolution
 *
 * Operadores puros sobre motifs que producen VARIACIONES coherentes.
 * La idea: en lugar de generar cada frase desde cero, la frase siguiente
 * HEREDA el motivo de la frase anterior y le aplica una transformacion.
 * Asi se percibe desarrollo tematico real, no solo "loop que muta".
 *
 * Tipos de evolucion (aplicables segun novelty / sectionKey / cycle):
 *   - TRANSPOSE      → sube o baja una segunda/tercera diatonica
 *   - INVERT         → espeja el motivo alrededor de un pivote
 *   - RETROGRADE     → toca el motivo al reves
 *   - AUGMENT        → duplica la longitud del motivo
 *   - ORNAMENT       → agrega nota de paso o apoyatura
 *   - CADENCE_SHIFT  → cambia la nota final (cadencia a dominante / relativa)
 *   - REHARMONIZE    → rota la progresion para generar contraste armonico
 *
 * API:
 *   evolveMotif(baseMotif, opType, options) → nuevo motif
 *   inheritAndEvolve(prevPlan, context) → nuevo set de {A, Aprime, B, Adouble}
 *   pickEvolutionOp(context) → string (tipo de operador a aplicar)
 */
(function() {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 9 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('phrase-evolution') : Math.random());

  function clampFn(v, min, max) { return Math.max(min, Math.min(max, v)); }

  // ============================================================
  // Operadores atomicos: cada uno toma un motif (degrees + rhythm)
  // y devuelve un motif transformado. NUNCA mutan el input.
  // ============================================================

  function transpose(motif, delta) {
    return {
      degrees: motif.degrees.map((d) => d + delta),
      rhythm: motif.rhythm.slice(),
    };
  }

  function invert(motif, pivot) {
    const pvt = Number.isFinite(pivot) ? pivot : motif.degrees[0];
    return {
      degrees: motif.degrees.map((d) => pvt - (d - pvt)),
      rhythm: motif.rhythm.slice(),
    };
  }

  function retrograde(motif) {
    return {
      degrees: motif.degrees.slice().reverse(),
      rhythm: motif.rhythm.slice(),
    };
  }

  // Duplicar longitud: entre cada par de notas del motivo original, inserta
  // una nota intermedia (promedio diatonico). Rhythm se extiende proporcionalmente.
  function augment(motif) {
    const degs = [];
    for (let i = 0; i < motif.degrees.length; i += 1) {
      degs.push(motif.degrees[i]);
      if (i < motif.degrees.length - 1) {
        const mid = Math.round((motif.degrees[i] + motif.degrees[i + 1]) / 2);
        degs.push(mid);
      }
    }
    return {
      degrees: degs,
      rhythm: motif.rhythm.slice(),
    };
  }

  // Ornamentar: duplica una nota con una apoyatura cromatica (semitono arriba)
  // en una posicion aleatoria. La ornamentacion no cambia la longitud total del motif.
  function ornament(motif) {
    const degs = motif.degrees.slice();
    if (degs.length < 2) return { degrees: degs, rhythm: motif.rhythm.slice() };
    const idx = 1 + Math.floor(tiradaDelCompas() * (degs.length - 1));
    // Inserta nota de paso: apoyatura +1 grado que resuelve a la original
    degs[idx] = degs[idx] + (tiradaDelCompas() < 0.5 ? 1 : -1);
    return {
      degrees: degs,
      rhythm: motif.rhythm.slice(),
    };
  }

  // Cambia la nota final: en lugar de cerrar en cadence, cierra en dominante
  // (+ 4 grados) o mediante (+ 2 grados) para abrir la frase.
  function cadenceShift(motif, targetDegree) {
    if (motif.degrees.length === 0) return motif;
    const degs = motif.degrees.slice();
    const target = Number.isFinite(targetDegree) ? targetDegree : 4;
    degs[degs.length - 1] = target;
    return {
      degrees: degs,
      rhythm: motif.rhythm.slice(),
    };
  }

  // ============================================================
  // Elige operador segun contexto (novelty, intensity, cicle, section).
  // Cicle 0 (primera frase): nunca evoluciona, es el motivo "tesis".
  // Cicle 1 (segunda): transpose o ornament (variacion leve).
  // Cicle 2+ y chorus/drop: retrograde o invert (contraste mas fuerte).
  // Cicle final: cadenceShift hacia tonica (cierre).
  // ============================================================
  function pickEvolutionOp(context) {
    const ctx = context || {};
    const cycle = Math.max(0, Number(ctx.cycle) || 0);
    const novelty = clampFn(Number(ctx.novelty) || 0.4, 0, 1);
    const sectionKey = String(ctx.sectionKey || 'loop');
    const isBoundary = Boolean(ctx.isSectionBoundary);

    // Cicle 0: sin evolucion, el motivo es la tesis
    if (cycle === 0) return 'NONE';

    // En boundary de seccion: operador fuerte para marcar contraste
    if (isBoundary) {
      const heavy = ['retrograde', 'invert', 'cadenceShift'];
      return heavy[Math.floor(tiradaDelCompas() * heavy.length)];
    }

    // RE-EXPOSICIÓN DEL HOOK: re-tocar el motivo VERBATIM periódicamente para que
    // el gancho VUELVA reconocible (desarrollo tipo A A' A B A, no deriva infinita).
    // verse/loop cada 2 frases; chorus/drop cada 3 (para no perder su energía).
    // novelty alto alarga el periodo (menos repetición si el usuario quiere variedad).
    const recallPeriod = (sectionKey === 'chorus' || sectionKey === 'drop') ? 3 : 2;
    const effectiveRecallPeriod = novelty > 0.7 ? recallPeriod + 1 : recallPeriod;
    if (cycle % effectiveRecallPeriod === 0) return 'NONE';

    // Chorus/drop: operadores mas dramaticos
    if (sectionKey === 'chorus' || sectionKey === 'drop') {
      const strong = ['transpose', 'invert', 'ornament', 'augment'];
      return strong[Math.floor(tiradaDelCompas() * strong.length)];
    }

    // Novelty alto: mas probable operador fuerte
    const pool = novelty > 0.6
      ? ['transpose', 'invert', 'retrograde', 'ornament']
      : ['transpose', 'ornament', 'ornament', 'transpose']; // mas conservador
    return pool[Math.floor(tiradaDelCompas() * pool.length)];
  }

  // ============================================================
  // Aplica un operador nombrado al motif. Todos los operadores son puros.
  // ============================================================
  function evolveMotif(baseMotif, opType, options) {
    const opts = options || {};
    if (!baseMotif || !Array.isArray(baseMotif.degrees)) return baseMotif;
    switch (opType) {
      case 'transpose': {
        // transpose +/- 1 grado, o +/- 2 (tercera diatonica)
        const delta = Number.isFinite(opts.delta)
          ? opts.delta
          : (tiradaDelCompas() < 0.5 ? 1 : 2) * (tiradaDelCompas() < 0.5 ? 1 : -1);
        return transpose(baseMotif, delta);
      }
      case 'invert': {
        return invert(baseMotif, opts.pivot);
      }
      case 'retrograde': {
        return retrograde(baseMotif);
      }
      case 'augment': {
        return augment(baseMotif);
      }
      case 'ornament': {
        return ornament(baseMotif);
      }
      case 'cadenceShift': {
        const target = Number.isFinite(opts.target) ? opts.target : (tiradaDelCompas() < 0.5 ? 4 : 2);
        return cadenceShift(baseMotif, target);
      }
      case 'NONE':
      default: {
        return {
          degrees: baseMotif.degrees.slice(),
          rhythm: baseMotif.rhythm.slice(),
        };
      }
    }
  }

  // ============================================================
  // Heredar y evolucionar: dado un plan anterior, produce un nuevo set
  // de 4 motivos (A, A', B, A'') derivados del motivo A anterior con
  // una evolucion aplicada. Asi la frase nueva "continua" la anterior.
  //
  // context: {
  //   cycle: n           // numero de frase en la cancion (0,1,2,...)
  //   novelty: 0-1
  //   sectionKey: string
  //   isSectionBoundary: bool
  //   genreHints: { cadence, leapMax }
  // }
  // ============================================================
  function inheritAndEvolve(prevPlan, context) {
    if (!prevPlan || !prevPlan.motifs?.A) return null;
    const ctx = context || {};
    const op = pickEvolutionOp(ctx);
    // Evoluciona motivo A (tesis). Las variantes A', B, A'' se derivan del nuevo A.
    const baseEvolved = evolveMotif(prevPlan.motifs.A, op);
    // Reusa las definiciones de desarrollo ya existentes si estan disponibles
    const developFn = (motif, variant) => {
      const degrees = motif.degrees.slice();
      if (variant === "A'") {
        for (let i = 0; i < degrees.length; i += 1) degrees[i] += 1;
      } else if (variant === 'B') {
        const pvt = degrees[0];
        for (let i = 0; i < degrees.length; i += 1) degrees[i] = pvt - (degrees[i] - pvt);
      } else if (variant === "A''") {
        const cadDeg = ctx.genreHints?.cadence ?? 0;
        degrees[degrees.length - 1] = cadDeg;
        if (degrees.length >= 2) {
          degrees[degrees.length - 2] = degrees[degrees.length - 1] + (tiradaDelCompas() < 0.5 ? 1 : -1);
        }
      }
      return { degrees, rhythm: motif.rhythm.slice() };
    };
    const motifs = {
      A: baseEvolved,
      Aprime: developFn(baseEvolved, "A'"),
      B: developFn(baseEvolved, 'B'),
      Adouble: developFn(baseEvolved, "A''"),
    };
    return {
      motifs,
      inheritedOp: op,
      parentPlanId: prevPlan.id,
    };
  }

  window.autoComposerPhraseEvolution = {
    evolveMotif,
    inheritAndEvolve,
    pickEvolutionOp,
    // Operadores atomicos por si algun consumidor quiere llamarlos directo
    transpose,
    invert,
    retrograde,
    augment,
    ornament,
    cadenceShift,
  };
  console.log('[AutoComposer.PhraseEvolution] Modulo cargado');
})();
