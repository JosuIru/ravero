/**
 * IDIOMA ELECTRÓNICO — los gestos que separan un sintetizador tocado de uno secuenciado.
 * ============================================================================
 * El informe de excelencia da a los electrónicos un 24 de media en "adornos", con edm,
 * minimal, techhouse y deephouse a CERO — la dimensión más floja de la familia con
 * diferencia. Y no es un fallo de la métrica: hay idiomas de ornamentación para flamenco,
 * balkan, celta, maqam, gypsy y reggae, y ninguno para electrónica. Las capas de firma
 * (signature-layers) aportan NOTAS —la 303 de acid, el arp de trance—, que es otra cosa:
 * el qué se toca, no el cómo.
 *
 * Los adornos de la electrónica no son mordentes ni apoyaturas. Son cuatro gestos, todos
 * heredados de cómo se maneja una máquina:
 *
 *  1) GLIDE (portamento) — la seña de la TB-303 y de todo el bajo de acid/psy. Dos notas
 *     contiguas se unen deslizando en vez de atacar la segunda. Se marca con slideFromMidi,
 *     el mismo campo que la voz ya interpreta.
 *  2) RETRIGGER / STUTTER — una nota larga se parte en repeticiones que ACELERAN. Es el
 *     "gate" del build de EDM y el ratchet del techno moderno. Lo que hace que una nota
 *     sostenida deje de ser un colchón y se convierta en tensión.
 *  3) SALTO DE OCTAVA — subir una octava en el punto alto de la frase. La seña del trance
 *     y del goa: la misma línea, otro plano.
 *  4) ACENTO DE MÁQUINA — la 303 no tiene dinámica continua, tiene ACENTO: unas notas
 *     marcadas y el resto planas. Acentuar el 1 y algún contratiempo da el pulso hipnótico;
 *     un jitter suave sobre todas lo mataría, así que aquí NO se hace.
 *
 * Todo determinista por semilla y sobre el clip MIDI: no toca el motor de audio ni los
 * pitches estructurales (salvo el salto de octava, que es el gesto en sí).
 *
 * Knobs: window.ELECTRONIC_IDIOM = false · ELECTRONIC_IDIOM_AMOUNT (0..1)
 */
(function () {
  'use strict';

  // Perfil por género: cuánto de cada gesto. Los valores son probabilidades sobre 100.
  // Un género que no esté aquí no recibe nada — esto no es un adorno genérico "para todo",
  // cada familia tiene su gesto dominante y meterlos todos en todas las sonaría a demo.
  const PERFIL = {
    // Ácidos y psicodélicos: el glide ES el género.
    acid:        { glide: 46, stutter: 10, octava: 6,  acento: 34 },
    goa:         { glide: 34, stutter: 14, octava: 20, acento: 30 },
    psytrance:   { glide: 38, stutter: 16, octava: 18, acento: 32 },
    // Techno y derivados: acento hipnótico y ratchets puntuales, poco glide.
    // TECHNO Y HARDTECHNO CASI NO LEEN SU FILA, y es a propósito (eval:capas, 2026-09-10: cero
    // llamadas en los dos). Su voz de arriba la escribe un generador propio que retorna antes de
    // llegar a este idioma: en techno el acorde con cola (5 de 6 caras; solo tk-melodica llega
    // aquí), en hardtechno el stab hipnótico de una nota en todas sus voces melódicas. Un glide o
    // un ratchet encima rompería justo esas dos decisiones. Las filas se quedan para los caminos
    // que sí caen aquí (tk-melodica, o el stab hipnótico cuando no genera); no "arreglar" el 0.
    techno:      { glide: 12, stutter: 20, octava: 8,  acento: 30 },
    hardtechno:  { glide: 10, stutter: 26, octava: 6,  acento: 34 },
    minimal:     { glide: 14, stutter: 16, octava: 6,  acento: 26 },
    techhouse:   { glide: 14, stutter: 18, octava: 10, acento: 28 },
    industrial:  { glide: 8,  stutter: 28, octava: 5,  acento: 32 },
    // House: más cantable, el gesto es el salto y el acento, no el ratchet.
    house:       { glide: 12, stutter: 10, octava: 16, acento: 24 },
    deephouse:   { glide: 16, stutter: 8,  octava: 14, acento: 20 },
    // Trance/EDM: el salto de octava y el gate del build.
    // EL GATE DE TRANCE, SOLO EN LA SUBIDA (2026-11-16, «sigue con el generador»). Su fila decía «el gate del build» y lo
    // repartía por toda la canción: el generador de trance escribe casi todas sus notas de 4 pasos o más, así que el 22 %
    // de ellas se partía en 4-5 repeticiones en el verso, el break y el drop por igual. Medido con el espía por etapas
    // (cara campana, 821 clips del lead): las notas repetidas pasaban del 8 al 47 % de los intervalos en este idioma y el
    // paso del 14 al 7 % —la línea de trance que el lector `melodia` daba SALTARINA—. En el build el ratchet es la
    // tensión que pide; fuera, la topline canta.
    trance:      { glide: 16, stutter: 22, octava: 26, acento: 24, stutterSoloEnLaSubida: true },
    edm:         { glide: 12, stutter: 28, octava: 24, acento: 26 },
    synthwave:   { glide: 20, stutter: 8,  octava: 14, acento: 18 },
    // Bass music: ratchets rápidos, glide de reese.
    drumandbass: { glide: 18, stutter: 24, octava: 12, acento: 30 },
    breakbeat:   { glide: 14, stutter: 22, octava: 10, acento: 28 },
    dubstep:     { glide: 24, stutter: 26, octava: 8,  acento: 32 },
    jungle:      { glide: 16, stutter: 24, octava: 10, acento: 30 },
    // Duros: todo acento y ratchet.
    gabber:      { glide: 6,  stutter: 30, octava: 6,  acento: 38 },
    // HARDCORE (07-30): tenía el perfil de gabber CLAVADO. Pero el gesto del happy hardcore
    // no es el ratchet, es el SALTO DE OCTAVA del riff cantable — el mismo recurso que el
    // trance, que es de donde viene. Sube octava (6→24) y baja stutter (30→18): la melodía
    // se canta, no se ametralla. El acento sigue alto porque el género es duro igualmente.
    hardcore:    { glide: 14, stutter: 18, octava: 24, acento: 32 },
    // LOS URBANOS, QUE NO ESTABAN (2026-08-05, del inventario de adornos: "revisa que los
    // adornos y efectos estén puestos con cariño"). drill, trap, hiphop, reggaeton y
    // afrobeats usan el MISMO generador melódico que los electrónicos (ELECTRONIC_MELODY_
    // GENRES los incluye) pero no tenían entrada aquí — y el propio módulo lo avisa por
    // escrito: "un género que no esté aquí no recibe nada". Cinco géneros con la melodía
    // pelada, sin un solo gesto: es parte de por qué el adorno que sí suena (el scratch)
    // se notaba "echado ahí", era el único.
    // Sus gestos NO son los del club: el urbano vive del glide corto de la 808 y del
    // acento sobre el tresillo, no del ratchet de 16avos ni del salto de octava del trance.
    drill:       { glide: 26, stutter: 14, octava: 10, acento: 34 },   // el slide del 808 es la firma
    trap:        { glide: 30, stutter: 12, octava: 8,  acento: 30 },
    hiphop:      { glide: 14, stutter: 6,  octava: 10, acento: 22 },   // el boom-bap no ametralla
    reggaeton:   { glide: 16, stutter: 10, octava: 12, acento: 28 },
    afrobeats:   { glide: 12, stutter: 8,  octava: 18, acento: 24 },   // cantable y saltarín
  };

  const REGISTRO_SUELO = 24;
  const REGISTRO_TECHO = 96;

  const FASE_DE_SUBIDA = /^(build|buildup|rise|subida)/;
  function esCompasDeSubida(compas) {
    if (!Number.isFinite(compas) || typeof window.getAutoComposerPhaseAtBar !== 'function') return true;   // sin reloj, como antes
    try { return FASE_DE_SUBIDA.test(String(window.getAutoComposerPhaseAtBar(compas)?.key || '')); } catch (e) { return true; }
  }

  function hash100(seed, indice) {
    let x = (Math.round(Number(seed) || 0) * 2654435761 + indice * 40503) >>> 0;
    x ^= x >>> 13;
    return (x >>> 0) % 100;
  }

  function crearNota(pitch, startStep, durationSteps, velocity) {
    const p = Math.max(REGISTRO_SUELO, Math.min(REGISTRO_TECHO, Math.round(pitch)));
    const v = Math.max(1, Math.min(127, Math.round(velocity)));
    if (typeof window.createMidiNote === 'function') return window.createMidiNote(p, startStep, Math.max(1, durationSteps), v);
    return { pitch: p, startStep, durationSteps: Math.max(1, durationSteps), velocity: v, selected: false };
  }

  /**
   * Aplica el idioma electrónico a un clip melódico. Muta midiClip.notes.
   * @param {Object} midiClip
   * @param {Object} opts { genre, seed, trackId, startBar } — startBar: compás musical del clip (el gate de subida lo necesita)
   */
  function applyElectronicIdiom(midiClip, opts) {
    const options = opts || {};
    const genero = String(options.genre || (window.state && window.state.autoComposerGenre) || '').toLowerCase();
    const perfil = PERFIL[genero];
    if (!perfil) return false;
    if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return false;
    // La percusión no se adorna, y el bajo tiene su propio idioma (el glide del bajo lo
    // pone la firma de acid): aquí solo las voces melódicas de arriba.
    const pista = String(options.trackId || '').toLowerCase();
    if (/^(kick|snare|hihat|clap|tom|perc|drum|bass|808|sub)/.test(pista)) return false;

    const cantidadRaw = Number(window.ELECTRONIC_IDIOM_AMOUNT);
    const cantidad = Number.isFinite(cantidadRaw) ? Math.max(0, Math.min(1, cantidadRaw)) : 1;
    const seed = Math.abs(Math.round(Number(options.seed) || 0)) % 1000;

    const ordenadas = midiClip.notes
      .filter((n) => n && Number.isFinite(Number(n.pitch)))
      .sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (ordenadas.length < 2) return false;

    let pitchMaximo = -Infinity;
    for (const nota of ordenadas) pitchMaximo = Math.max(pitchMaximo, Number(nota.pitch) || 0);

    const salida = [];
    let adornadas = 0;
    for (let i = 0; i < ordenadas.length; i += 1) {
      const nota = ordenadas[i];
      const inicio = Number(nota.startStep) || 0;
      const duracion = Math.max(1, Math.round(Number(nota.durationSteps) || 1));
      const pitch = Math.round(Number(nota.pitch));
      const velocidad = Number(nota.velocity) || 90;
      const h = hash100(seed, i);
      const siguiente = ordenadas[i + 1];
      const esUltima = i === ordenadas.length - 1;

      // 1) RETRIGGER que ACELERA: nota larga → repeticiones cada vez más juntas. El gate.
      //    Solo en notas largas y nunca en la última (el cierre debe aterrizar limpio).
      const stutterAqui = !perfil.stutterSoloEnLaSubida || esCompasDeSubida(Number(options.startBar) + Math.floor(inicio / 16));
      if (!esUltima && duracion >= 4 && stutterAqui && h < Math.round(perfil.stutter * cantidad)) {
        // ACELERA DE VERDAD (07-26). La primera versión repartía con
        // `(duracion - paso) / (golpes - k) * 0.9`, que da [3,3,3,3,4] para dur 16: el
        // último tramo sale MÁS LARGO, o sea que FRENA al final — justo lo contrario del
        // gate, y se percibe como que el lead va desacompasado. Ahora los tramos se reparten
        // con pesos decrecientes explícitos y el resto se ajusta al final, así que suman
        // exacto Y cada golpe es más corto que el anterior.
        const golpes = duracion >= 8 ? 5 : 4;
        const pesos = [];
        for (let k = 0; k < golpes; k += 1) pesos.push(golpes - k);      // 5,4,3,2,1
        const sumaPesos = pesos.reduce((a, b) => a + b, 0);
        const trozos = pesos.map((peso) => Math.max(1, Math.floor((duracion * peso) / sumaPesos)));
        // El redondeo hacia abajo deja resto: se lo queda el PRIMER tramo (el más largo),
        // no el último, para no volver a alargar el final.
        let sobra = duracion - trozos.reduce((a, b) => a + b, 0);
        while (sobra > 0) { trozos[0] += 1; sobra -= 1; }
        while (sobra < 0 && trozos.length > 1) { trozos.pop(); sobra = duracion - trozos.reduce((a, b) => a + b, 0); }
        let paso = 0;
        for (let k = 0; k < trozos.length; k += 1) {
          const decae = 1 - (k / trozos.length) * 0.35;
          salida.push(crearNota(pitch, inicio + paso, trozos[k], velocidad * decae));
          paso += trozos[k];
        }
        adornadas += 1;
        continue;
      }

      // 2) SALTO DE OCTAVA en el punto alto de la frase: la misma línea, otro plano.
      if (!esUltima && pitch >= pitchMaximo - 1 && h >= 50 && h < 50 + Math.round(perfil.octava * cantidad)) {
        const arriba = pitch + 12;
        salida.push(arriba <= REGISTRO_TECHO
          ? crearNota(arriba, inicio, duracion, velocidad)
          : crearNota(pitch - 12 >= REGISTRO_SUELO ? pitch - 12 : pitch, inicio, duracion, velocidad));
        adornadas += 1;
        continue;
      }

      // 3) GLIDE entre contiguas y cercanas: la segunda entra deslizando desde la primera.
      //    No añade notas — marca el campo que la voz ya interpreta (el slide de la 303).
      // Desde una nota de UN paso el glide no se oye como portamento: a 140 BPM ese paso
      // dura 0.10 s y el deslizamiento sale como un chasquido. Mínimo 2 pasos de origen.
      if (siguiente && duracion >= 2 && duracion <= 4) {
        const salto = Math.abs(Math.round(Number(siguiente.pitch)) - pitch);
        if (salto > 0 && salto <= 7 && hash100(seed + 61, i) < Math.round(perfil.glide * cantidad)) {
          siguiente.slideFromMidi = pitch;
          adornadas += 1;
        }
      }
      salida.push(nota);
    }

    // 4) ACENTO DE MÁQUINA — no es jitter humano: es acento binario, como la 303. Las notas
    //    en el pulso fuerte y algún contratiempo marcado, el resto plano. Justo lo contrario
    //    del arco de frase de un instrumento acústico, y por eso no se reutiliza aquel.
    const umbralAcento = Math.round(perfil.acento * cantidad);
    if (umbralAcento > 0) {
      for (let i = 0; i < salida.length; i += 1) {
        const paso = (Number(salida[i].startStep) || 0) % 16;
        const enPulso = paso % 4 === 0;
        const marcada = hash100(seed + 149, i) < umbralAcento;
        const factor = enPulso ? 1.12 : (marcada ? 1.06 : 0.88);
        salida[i].velocity = Math.max(20, Math.min(127, Math.round((Number(salida[i].velocity) || 90) * factor)));
      }
    }

    if (!adornadas) return false;
    midiClip.notes = salida.sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.recordLayerEvents === 'function') {
      window.AutoDJCompositionTrace.recordLayerEvents('ElectronicIdiom', adornadas, { track: pista });
    }
    return true;
  }

  window.applyElectronicIdiom = applyElectronicIdiom;
})();
