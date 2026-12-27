/**
 * LOS METALES DEL REGGAE — riff de llamada, no melodía prestada
 * ============================================================================
 * EL HUECO (2026-09-06, oído: "las trompetas de reggae suenan a funeral y el reggae entero
 * sin ganas, pobre"; ficha de nyabinghi): la pista `brass` la escribía ClipNotes/PatternFallback
 * —material de otra pista— y luego `applyReggaeHorns` lo alargaba en swells. Los metales de
 * reggae y rocksteady (ska de los 60, las bandas de sesión de los 80, los horns del roots) no cantan una melodía:
 * PUNTÚAN. Es el mismo hueco que tapó la moña de salsa, con otro idioma:
 *
 *  · ES UN RIFF DE LLAMADA DE DOS COMPASES. Una figura corta, la misma toda la canción
 *    (semilla por canción), que entra, remata y se calla. La repetición es el gancho.
 *
 *  · CAE A CONTRATIEMPO. El reggae vive en el "y" (el skank). La figura pone sus golpes en
 *    los contratiempos (pasos 2, 6, 10, 14) y remata en un tiempo fuerte del compás par: la
 *    tensión del contratiempo se resuelve en el uno.
 *
 *  · VA EN BLOQUE. Dos voces, la de abajo a una tercera DIATÓNICA (de la escala viva) por
 *    debajo: sección de metales, no un solista.
 *
 *  · CORTO Y CON GANAS. Uno o dos pasos por golpe, velocity alta (el puñetazo): justo lo
 *    contrario del swell que sonaba a funeral.
 *
 *  · Y RESPIRA. Dentro del pico toca tres de cada cuatro compases (el segundo del ciclo lo
 *    deja libre); fuera del pico solo remata el cuarto compás de cada frase. El plan de capas
 *    por sección ya apaga los metales en intro/groove/build: aquí se decide QUÉ tocan cuando
 *    les toca sonar. `hornsRespondenAlSolista` (reggae-idiom) sigue quitando los golpes que
 *    pisan al solista: los metales contestan, no compiten.
 *
 * Silencio deliberado = clip vacío firmado ('metales-callan'), nunca `false`: devolver false
 * dejaba que la ruta genérica escribiera encima (medido en salsa: ese material iba al 23 %
 * fuera y en bucle).
 *
 * Knob: window.REGGAE_BRASS_RIFF = false → vuelve a la ruta genérica.
 */
(function () {
  'use strict';

  const GENEROS = /^(reggae|rocksteady|raggamuffin)$/;
  const REGISTRO_MIN = 57;    // trompeta de sección: cómoda, brillante sin chillar
  const REGISTRO_MAX = 79;

  // Tres figuras de dos compases (pasos relativos al ciclo de 32). Todas a contratiempo,
  // todas rematan en un tiempo fuerte del segundo compás: la llamada y su resolución.
  const FIGURAS = [
    { golpes: [2, 6, 10, 16 + 0], acento: 3 },            // tres "y" y remate en el uno
    { golpes: [6, 10, 14, 16 + 4], acento: 3 },           // arranca tarde, remata en el dos
    { golpes: [2, 10, 16 + 2, 16 + 6, 16 + 8], acento: 4 }, // pregunta corta, respuesta larga
  ];

  function plegar(altura) {
    let nota = Math.round(altura);
    while (nota > REGISTRO_MAX) nota -= 12;
    while (nota < REGISTRO_MIN) nota += 12;
    return nota;
  }

  /** Semilla estable por canción: el riff es EL MISMO toda la canción. */
  function semillaDeLaCancion() {
    const estado = window.state || {};
    const cancion = Number(estado.autoComposerSongCounter) || 0;
    const tonica = Number(estado.autoComposerPhraseRoot) || 48;
    return ((cancion * 2654435761) ^ (tonica * 40503)) >>> 0;
  }

  function enElPico() {
    const fase = String((window.state || {}).autoComposerMacroPhase || '').toLowerCase();
    return /peak|final|drop|chorus/.test(fase);
  }

  function generarMetalesDeReggae(midiClip, contexto) {
    if (window.REGGAE_BRASS_RIFF === false) return false;
    const { clip, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
      acordeDiatonicoDesde } = contexto || {};
    if (!midiClip || !clip) return false;
    if (!/^(brass|horns|trumpet|trombone)/.test(String(trackLower || ''))) return false;
    const estado = window.state || {};
    if (!GENEROS.test(String(estado.autoComposerGenre || '').toLowerCase())) return false;
    if (typeof acordeDiatonicoDesde !== 'function') return false;

    const pasosPorCompas = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const compasInicial = Math.max(0, Math.round(Number(clip.startBar) || 0));
    const semilla = semillaDeLaCancion();
    const figura = FIGURAS[semilla % FIGURAS.length];
    const pico = enElPico();
    const notas = [];
    const RAIZ_MINIMA = 24;

    // La figura vive en ciclos de DOS compases alineados al compás absoluto par.
    for (let compas = 0; compas < compases; compas += 1) {
      const compasAbsoluto = compasInicial + compas;
      const posicionEnCiclo = compasAbsoluto % 2;              // 0 = llamada, 1 = remate
      const posicionEnFrase = compasAbsoluto % 4;
      // RESPIRA: en el pico calla el segundo compás de cada cuatro; fuera del pico solo
      // suena el ciclo que termina en el cuarto compás de la frase (el remate).
      if (pico ? (posicionEnFrase === 1) : (posicionEnFrase < 2)) continue;

      const porCompas = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length)
        ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)])
        : NaN;
      const raizCruda = (Number.isFinite(porCompas) && porCompas >= RAIZ_MINIMA)
        ? porCompas : Number(chordRootForClip);
      if (!Number.isFinite(raizCruda) || raizCruda < RAIZ_MINIMA) continue;
      const calidad = acordeDiatonicoDesde(raizCruda, null, null) || {};
      const tercera = Number.isFinite(Number(calidad.tercera)) ? Number(calidad.tercera) : 4;
      const quinta = Number.isFinite(Number(calidad.quinta)) ? Number(calidad.quinta) : 7;
      // El dibujo se mueve por las notas del acorde: raíz, tercera, quinta, octava.
      const grados = [0, tercera, quinta, 12];
      const base = compas * pasosPorCompas;

      figura.golpes.forEach((pasoEnCiclo, indice) => {
        const compasDelGolpe = Math.floor(pasoEnCiclo / pasosPorCompas);
        if (compasDelGolpe !== posicionEnCiclo) return;
        const paso = pasoEnCiclo - compasDelGolpe * pasosPorCompas;
        // La voz de arriba nunca es la raíz (el bajo ya la tiene): tercera, quinta u octava.
        const indiceGrado = 1 + ((semilla + indice * 5 + posicionEnCiclo * 3) % (grados.length - 1));
        const arriba = plegar(raizCruda + grados[indiceGrado] + 12);
        // BLOQUE SOBRE EL ACORDE (medido a la primera: una "tercera" fija por debajo daba 7 de
        // 29 notas fuera). La voz de abajo es la nota del acorde inmediatamente inferior:
        // tercera bajo la quinta, raíz bajo la tercera, quinta bajo la octava. Siempre dentro.
        const abajo = plegar(raizCruda + grados[indiceGrado - 1] + 12);
        const esRemate = indice === figura.acento;
        const velocidad = esRemate ? 110 : 98;
        const duracion = esRemate ? 3 : 1;                         // el remate se sostiene un poco; el resto pica
        const mk = (altura, vel) => (typeof window.createMidiNote === 'function'
          ? window.createMidiNote(altura, base + paso, duracion, vel)
          : { pitch: altura, startStep: base + paso, durationSteps: duracion, velocity: vel, selected: false });
        notas.push(mk(arriba, velocidad));
        notas.push(mk(abajo, Math.max(64, velocidad - 12)));
      });
    }

    if (!notas.length) {
      // Todo el clip cayó en compases de respiro: silencio DELIBERADO, firmado.
      midiClip.notes = [];
      midiClip.length = compases * pasosPorCompas;
      midiClip.modifiedAt = Date.now();
      if (typeof traceComposition === 'function') traceComposition({ generator: 'HornsDeReggae', role: 'metales-callan' });
      return true;
    }
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') {
      window.normalizeMidiClipNotePositionsInClip(midiClip);
    }
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') traceComposition({ generator: 'HornsDeReggae', role: 'metales' });
    return true;
  }

  /**
   * EL COLCHÓN (2026-09-07, oído: "al reggae le faltan guitarras o algo que le dé cuerpo; suenan
   * notas sueltas y el bajo solo mucho rato"). Skank y bubble son golpes de un paso: a 70 BPM
   * entre golpe y golpe hay silencio. Lo que sostiene la banda es un Hammond con el acorde del
   * compás: tríada cerrada en registro medio, velocity suave, y cambia con el acorde. Sin esto,
   * la pista `chords` de reggae caía al skank (otro chop más).
   * REPICA en los cuatro contratiempos desde 2026-09-18 (era una nota tenida de 14 pasos = 2,4 s
   * a 86 BPM, y el oído lo oía como "se va a parar"): ver la nota dentro del bucle.
   * Knobs: window.REGGAE_COLCHON = false → ruta genérica ·
   *        window.REGGAE_COLCHON_REPICA = false → vuelve al acorde tenido.
   */
  function generarColchonDeReggae(midiClip, contexto) {
    if (window.REGGAE_COLCHON === false) return false;
    const { clip, trackLower, chordRootForClip, chordRootPerBarForClip, traceComposition,
      acordeDiatonicoDesde } = contexto || {};
    if (!midiClip || !clip || String(trackLower || '') !== 'chords') return false;
    const estado = window.state || {};
    if (!GENEROS.test(String(estado.autoComposerGenre || '').toLowerCase())) return false;
    if (typeof acordeDiatonicoDesde !== 'function') return false;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.min(8, Math.round(Number(clip.durationBars) || 1)));
    const notas = [];
    const plegarMedio = (v) => { let n = Math.round(v); while (n > 67) n -= 12; while (n < 52) n += 12; return n; };
    for (let compas = 0; compas < compases; compas += 1) {
      const porCompas = (Array.isArray(chordRootPerBarForClip) && chordRootPerBarForClip.length)
        ? Number(chordRootPerBarForClip[Math.min(compas, chordRootPerBarForClip.length - 1)]) : NaN;
      const raiz = (Number.isFinite(porCompas) && porCompas >= 24) ? porCompas : Number(chordRootForClip);
      if (!Number.isFinite(raiz) || raiz < 24) continue;
      const calidad = acordeDiatonicoDesde(raiz, null, null) || {};
      const tercera = Number.isFinite(Number(calidad.tercera)) ? Number(calidad.tercera) : 4;
      const quinta = Number.isFinite(Number(calidad.quinta)) ? Number(calidad.quinta) : 7;
      const base = compas * pasosPorCompas;
      // EL HAMMOND REPICA, NO SE QUEDA TENIDO (2026-09-18, dictamen de oído: "parece que se va
      // a parar… suenan como lentas, estiradas, y pasa con todo el reggae").
      //
      // Esto escribía UNA nota por grado de `pasosPorCompas - 2` = 14 pasos. A los 86 BPM de
      // reggae eso son 2,4 SEGUNDOS de acorde quieto, y medido con la traza de estirado era la
      // voz más larga del género por goleada: `chords` con 11,7 pasos de media y 16,7 de máximo
      // —el 100 % de sus notas marcadas como largas— mientras el skank iba a 1,9, el bajo a 1,3
      // y el bubble a 0,8. Con el resto del género picado y esta voz plana encima, lo que se oye
      // es arrastre; el oído lo atribuía incluso a los metales, que están en 0,44 s y no tenían
      // la culpa.
      //
      // El cuerpo que esta voz vino a dar (nota de 09-07: "skank y bubble son golpes de un paso,
      // entre golpe y golpe hay silencio") NO se pierde: suena el mismo acorde y casi el mismo
      // tiempo total. Lo que cambia es que ATACA cuatro veces en vez de una, en los cuatro
      // contratiempos —el "y" de cada tiempo, donde ya entraba—, que es el organ shuffle de toda
      // la vida y el sitio que el género le da al teclado. Más ataques con la misma armonía es
      // literalmente lo que se pidió: "más notas por acorde para que parezca más vivo".
      // El primero y el tercero pesan más: sin esa jerarquía cuatro golpes iguales son una
      // máquina, no un organista.
      // Knob: window.REGGAE_COLCHON_REPICA = false devuelve el acorde tenido de antes.
      const repica = window.REGGAE_COLCHON_REPICA !== false;
      // EL PAPEL DE LA CANCIÓN (2026-12-07, manos-del-skank.js): en reggae el Hammond no dobla a la guitarra.
      const ataquesDelPapel = window.GuitarrasDeClip?.manosDelSkank?.ataquesDelHammond?.(Math.max(0, Math.round(Number(clip.startBar) || 0)) + compas);
      const ataques = (repica && ataquesDelPapel) || (repica
        ? [{ paso: 2, dur: 3, vel: 66 }, { paso: 6, dur: 3, vel: 56 },
          { paso: 10, dur: 3, vel: 62 }, { paso: 14, dur: 3, vel: 54 }]
        : [{ paso: 2, dur: pasosPorCompas - 2, vel: 62 }]);
      for (const grado of [0, tercera, quinta]) {
        const altura = plegarMedio(raiz + grado + 12);
        for (const ataque of ataques) {
          notas.push(typeof window.createMidiNote === 'function'
            ? window.createMidiNote(altura, base + ataque.paso, ataque.dur, ataque.vel)
            : { pitch: altura, startStep: base + ataque.paso, durationSteps: ataque.dur, velocity: ataque.vel, selected: false });
        }
      }
    }
    if (!notas.length) return false;
    midiClip.notes = notas;
    midiClip.length = compases * pasosPorCompas;
    if (typeof window.normalizeMidiClipNotePositionsInClip === 'function') window.normalizeMidiClipNotePositionsInClip(midiClip);
    midiClip.modifiedAt = Date.now();
    if (typeof traceComposition === 'function') traceComposition({ generator: 'ColchonHammond', role: 'rhythm' });
    return true;
  }

  window.HornsDeReggae = { generar: generarMetalesDeReggae, colchon: generarColchonDeReggae, FIGURAS };
  window.generarMetalesDeReggae = generarMetalesDeReggae;
  window.generarColchonDeReggae = generarColchonDeReggae;
})();
