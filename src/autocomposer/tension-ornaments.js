// ============================================================================
// ORNAMENTOS DE TENSIÓN — apoyaturas que RESUELVEN (dramaturgia Fase 3, palanca 2)
// ----------------------------------------------------------------------------
// La queja de fondo del plan: "falta tensión/resolución" — las líneas melódicas
// enuncian notas correctas pero nunca APOYAN: no hay disonancia breve que ceda.
// Ingravidez ya escribe su "suspiro" (grace suave descendente, para dormir);
// esto es el gesto opuesto y general: la APOYATURA ACENTUADA clásica —
// una nota un grado POR ENCIMA pisa el ataque con más peso (la tensión) y
// resuelve cediendo a la nota real (la resolución, más suave).
//
// La DENSIDAD sigue la curva de tensión del EmotionDirector: en los valles casi
// no hay (la calma no apoya), hacia el clímax la línea se carga de apoyaturas.
// Así la tensión macro no solo se OYE en dinámica (EMOTION_ARC) sino en la
// propia ESCRITURA melódica.
//
// Solo actúa sobre notas LARGAS (dur≥3): las líneas rápidas (303, arps, reels)
// quedan fuera por construcción — una apoyatura necesita sitio para respirar.
// Diatónica siempre (grado superior de la escala activa): tensa sin desafinar.
//
// Consumidor: las rutas de LEAD de refresh-managed-clip-midi (antes del pase de
// arco de frase, para que el arco module también las apoyaturas).
//        window.TENSION_ORNAMENTS_AMOUNT (0..1, default 1, escala la densidad)
// ============================================================================
(() => {
  "use strict";

  function applyTensionOrnamentsToClipNotes(notes, options = {}) {
    if (!Array.isArray(notes) || !notes.length) return notes;
    if (typeof window.EmotionDirector?.atBar !== "function") return notes;

    const state = window.state || {};
    const stepsPerBar = Math.max(4, Math.round(Number(options.stepsPerBar) || 16));
    const clipStartBar = Math.max(0, Math.round(Number(options.startBar) || 0));
    const amountRaw = Number(window.TENSION_ORNAMENTS_AMOUNT);
    // El Director Artístico (F5) modula la densidad según la intención de la
    // canción: la íntima se carga de apoyos (×1.4), la hipnótica casi los apaga.
    const directorKnob = (typeof window.ArtisticDirector?.getKnob === "function")
      ? window.ArtisticDirector.getKnob("apoyaturas", 1) : 1;
    // LA ASPEREZA DECLARADA COMO DOSIS (2026-08-12, eval:artistica: aspereza r=−0,22,
    // INVERTIDA — las canciones que declaran más disonancia tocaban menos). La apoyatura
    // ES el roce honesto de este motor (una 2ª pisando el ataque que resuelve), así que
    // la emoción la dosifica: furia (dissonance 0,5) apoya el doble, serenidad/alegría
    // (0,05-0,10) casi nada. Rango del factor: 0,45..1,65 — nunca apaga del todo (la
    // tensión macro sigue mandando) ni convierte la línea en metralleta (el cupo por
    // compás sigue vigente).
    const disonanciaDeclarada = (typeof window.EmotionEngine?.getEmotionDissonance === "function")
      ? Number(window.EmotionEngine.getEmotionDissonance()) : null;
    const factorAspereza = Number.isFinite(disonanciaDeclarada)
      ? Math.max(0.45, Math.min(1.65, 0.35 + disonanciaDeclarada * 2.6)) : 1;
    const amount = (Number.isFinite(amountRaw) ? Math.max(0, Math.min(1, amountRaw)) : 1)
      * directorKnob * factorAspereza;
    if (amount <= 0) return notes;

    // Grado diatónico superior en la escala activa (mismo patrón que el suspiro
    // de ingravidez: consonante con el modo, nunca cromático fuera de escala).
    const scaleSteps = (typeof window.buildAutoComposerScaleSteps === "function")
      ? window.buildAutoComposerScaleSteps(state.autoComposerScale || "aeolian")
      : [0, 2, 3, 5, 7, 8, 10];
    const rootPc = ((((Number(state.autoComposerPhraseRoot) || 48) % 12) + 12) % 12);
    const upperDegree = (pitch) => {
      for (let s = 1; s <= 3; s += 1) {
        if (scaleSteps.includes(((((pitch + s) - rootPc) % 12) + 12) % 12)) return pitch + s;
      }
      return pitch + 2;
    };

    // Tensión del compás, memoizada (atBar recorre el perfil macro en cada llamada).
    const tensionByBar = new Map();
    const tensionAtBar = (absoluteBar) => {
      if (!tensionByBar.has(absoluteBar)) {
        const t = Number(window.EmotionDirector.atBar(absoluteBar)?.tension);
        tensionByBar.set(absoluteBar, Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0);
      }
      return tensionByBar.get(absoluteBar);
    };

    const mkNote = (pitch, startStep, durationSteps, velocity) =>
      (typeof window.createMidiNote === "function")
        ? window.createMidiNote(pitch, startStep, durationSteps, velocity)
        : { pitch, startStep, durationSteps, velocity };

    // UNA APOYATURA POR COMPÁS COMO MUCHO (2026-07-30, oído: "los adornos se disparan con
    // metralleta, a destajo y sin mucha elaboración"). Dos cosas se juntaron:
    //
    //   · La densidad era EL DOBLE de lo que dice el comentario de abajo. Con
    //     `positionSeed >= tension*6` sobre un seed de 0..9, la tensión 0,6 ornamenta 4 de
    //     cada 10 notas largas, no 2; en el clímax, 6 de cada 10.
    //   · Y hasta hoy no se notaba porque el arco macro estaba CONGELADO en `intro`
    //     (tensión 0,25, por debajo del gate de 0,55): no sonaba ni una. Al arreglar el
    //     reloj musical, el mismo código pasó de cero apoyaturas a media línea ornamentada.
    //
    // Pero el problema de fondo no es cuántas, es que se AMONTONAN: un instrumentista no
    // apoya en cada nota larga seguida, coloca la apoyatura en la nota que remata la frase.
    // Así que además del ajuste de densidad hay un CUPO POR COMPÁS: se elige la mejor
    // candidata del compás —la más larga, y a igualdad la más aguda— y las demás pasan
    // limpias. Es lo que convierte "echado por echar" en un gesto.
    // Knob: window.TENSION_ORNAMENTS_POR_COMPAS (default 1).
    const cupoPorCompas = Math.max(1, Math.round(Number(window.TENSION_ORNAMENTS_POR_COMPAS) || 1));
    const mejorDelCompas = new Map();
    for (const note of notes) {
      const paso = Number(note?.startStep);
      const dur = Number(note?.durationSteps) || 1;
      if (!note || !Number.isFinite(paso) || dur < 3) continue;
      const compas = Math.floor(Math.max(0, paso) / stepsPerBar);
      const lista = mejorDelCompas.get(compas) || [];
      lista.push(note);
      mejorDelCompas.set(compas, lista);
    }
    const elegidas = new Set();
    for (const lista of mejorDelCompas.values()) {
      lista
        .slice()
        .sort((a, b) => ((Number(b.durationSteps) || 1) - (Number(a.durationSteps) || 1))
          || ((Number(b.pitch) || 0) - (Number(a.pitch) || 0)))
        .slice(0, cupoPorCompas)
        .forEach((n) => elegidas.add(n));
    }

    const ornamented = [];
    let changed = false;
    for (const note of notes) {
      const noteStep = Number(note?.startStep);
      const noteDur = Number(note?.durationSteps) || 1;
      if (!note || !Number.isFinite(noteStep) || noteDur < 3) { ornamented.push(note); continue; }
      const absoluteBar = clipStartBar + Math.floor(Math.max(0, noteStep) / stepsPerBar);
      const tension = tensionAtBar(absoluteBar);
      if (tension < 0.55) { ornamented.push(note); continue; }
      // Solo la nota que remata el compás (ver el cupo de arriba): las demás, limpias.
      if (!elegidas.has(note)) { ornamented.push(note); continue; }
      // Sorteo DETERMINISTA por posición (mismo resultado al re-renderizar el clip).
      // Densidad ∝ tensión, AHORA la que el comentario decía: 0,55 (el gate) → ninguna,
      // 0,6 → ~2/10 de las candidatas, 1,0 → ~6/10. La fórmula vieja (`tension * 6`) daba el
      // doble en la mitad baja del rango porque no restaba el gate.
      const positionSeed = (clipStartBar * 31 + noteStep * 7) % 10;
      const cuantasDeDiez = Math.max(0, (tension - 0.55) / 0.45) * 6 * amount;
      if (positionSeed >= cuantasDeDiez) { ornamented.push(note); continue; }
      // APOYATURA QUE CABE EN EL INSTRUMENTO (2026-07-28). Oído: "en clásica los adornos
      // a veces chirrían en lo agudo, y parecen echados por echar sin mucho cariño".
      //
      // Las dos quejas eran el mismo fallo. El único límite era 108 (Do8), un techo
      // teórico que ningún banco alcanza: el violín llega a midi 100, strings-ensemble a
      // 86 y la flauta a 96. Si la nota base ya estaba arriba, el adorno la subía MÁS y
      // se salía del banco → la muestra se estira y chirría. Y como se aplicaba igual
      // estuviera donde estuviera la nota, sonaba mecánico: "echado por echar".
      //
      // Un instrumentista real no hace eso. Si el mordente no le cabe hacia arriba, lo
      // hace hacia ABAJO — el mordente inferior es igual de idiomático en el repertorio
      // clásico y barroco, no es un apaño. Así que aquí: si el adorno superior se sale
      // del registro cómodo, se voltea en vez de recortarse o de dispararse igualmente.
      const notaBase = Number(note.pitch) || 60;
      // LA APOYATURA CROMÁTICA — LA ASPEREZA QUE NO LLEGABA (2026-08-30).
      // eval:artistica medía la correlación entre la aspereza DECLARADA por la emoción y
      // la que se oye: r = 0,02 en la línea y 0,11 entre pistas. O sea, ninguna. La cadena
      // existía —furia declara dissonance 0,50 y de ahí sale el factor de dosis de aquí
      // arriba, además del `span` de saltos en symbolic-composer— pero se quedaba en
      // CUÁNTAS apoyaturas y CUÁN amplios los saltos. Nunca en la aspereza misma: este
      // adorno siempre ha sido diatónico ("nunca cromático fuera de escala", ver
      // upperDegree), y lo que un oyente —y el evaluador— llaman aspereza es el SEMITONO.
      //
      // Una apoyatura cromática es idioma, no un error: la nota que pisa el beat medio
      // tono por encima y resuelve bajando es el gesto de tensión más viejo que hay, del
      // barroco al blues. Solo tiene sentido donde la emoción la pide, así que la
      // probabilidad va con la disonancia declarada: furia (0,50) la usa a menudo,
      // serenidad (0,06) casi nunca, y sin emoción no se usa jamás.
      // Se aplica SOLO a la apoyatura (una nota breve que resuelve enseguida), nunca a la
      // nota real: la línea no se desafina, se tensa.
      // …y nunca sobre un bordón fijo (2026-10-26): en asiandub/indian la tanpura clava la tónica y una apoyatura
      // fuera del raga se oye desafinada, no tensa (misma razón que en emotion-roughness). Apoyatura diatónica.
      const generoDeBordon = /^(asiandub|indian)$/.test(String(window.state?.autoComposerGenre || "").toLowerCase());
      const cromaticaPosible = !generoDeBordon && Number.isFinite(disonanciaDeclarada) && disonanciaDeclarada > 0.18;
      // De 0,18 a 0,50 → de 0 a ~0,64 de probabilidad: la furia la usa dos de cada tres
      // veces, la nostalgia (0,20) casi nunca. Determinista por posición para no romper
      // la idempotencia del clip (el punto único regenera el mismo clip muchas veces).
      const azarCromatico = ((clipStartBar * 7919 + noteStep * 104729) % 1000) / 1000;
      const usaCromatica = cromaticaPosible
        && azarCromatico < Math.min(0.64, (disonanciaDeclarada - 0.18) * 2);
      const superior = usaCromatica ? notaBase + 1 : upperDegree(notaBase);
      // Techo cómodo del catálogo acústico: por encima de 88 (mi6) casi ningún banco
      // melódico tiene muestra propia y todo se estira.
      const TECHO_COMODO = 88;
      let gracePitch;
      if (superior <= TECHO_COMODO) {
        gracePitch = superior;
      } else {
        // Mordente INFERIOR: un semitono o un tono por debajo, según lo que dé la escala.
        const inferior = notaBase - (superior - notaBase);
        gracePitch = Math.max(24, inferior);
      }
      const baseVelocity = Number(note.velocity) || 90;
      // La apoyatura ACENTUADA: la disonancia pisa el beat con MÁS peso...
      ornamented.push(mkNote(gracePitch, noteStep, 1,
        Math.max(1, Math.min(127, Math.round(baseVelocity * 1.06)))));
      // ...y la nota real resuelve cediendo (más suave, desplazada tras la grace).
      ornamented.push(mkNote(Number(note.pitch) || 60, noteStep + 1,
        Math.max(1, noteDur - 1),
        Math.max(1, Math.round(baseVelocity * 0.92))));
      changed = true;
    }
    return changed ? ornamented : notes;
  }

  window.applyTensionOrnamentsToClipNotes = applyTensionOrnamentsToClipNotes;
})();
