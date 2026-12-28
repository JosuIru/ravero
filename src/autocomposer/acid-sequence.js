/**
 * AcidSequenceGenerator — secuencia ACID/303 para goa/psytrance/acid.
 *
 * El ElectronicMelodyGenerator daba un MOTIVO melódico (bien para techno/trance/house),
 * pero goa/psy/acid NO son "melódicos": su firma es una SECUENCIA 303 hipnótica — una
 * línea root-heavy con saltos de octava, cromatismos (b2/b3), slides (legato) y acentos,
 * que se REPITE y MUTA despacio (no una frase que evoluciona). Esto la genera: el
 * equivalente del MaqamMelodyGenerator para la electrónica psicodélica.
 *
 * Interfaz idéntica a los demás generadores (isReady / generateRhythmicPhrase /
 * generatePhrase / toMidi). Las octavas se codifican con sufijo '^' en el grado, que
 * SU PROPIO toMidi entiende (+12). Opt-out: window.ACID_SEQUENCE_ENABLED = false.
 * Géneros: window.ACID_SEQUENCE_GENRES (def goa/psytrance/acid).
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 10 tiradas de este archivo eligen QUÉ nota y QUÉ figura;
  // con Math.random la canción del enlace ?n= no se repetía. Cada frase toma el dado de su compás
  // (Semillas.dadoDelCompas). Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDelCompas = Math.random;

  const DEGREE_SEMITONES = {
    '1': 0, 'b2': 1, '2': 2, 'b3': 3, '3': 4, '4': 5, 'b5': 6, '5': 7, 'b6': 8, '6': 9, 'b7': 10, '7': 11,
  };

  // Escalas idiomáticas psy/acid (oscuras/tensas).
  const ACID_SCALES = {
    phrygian: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],
    phrygianDominant: ['1', 'b2', '3', '4', '5', 'b6', 'b7'],
    minor: ['1', '2', 'b3', '4', '5', 'b6', 'b7'],
    harmonicMinor: ['1', '2', 'b3', '4', '5', 'b6', '7'],
  };
  const GENRE_SCALE = { goa: 'phrygian', psytrance: 'phrygian', acid: 'phrygian', psy: 'phrygian', darkpsy: 'phrygian' };

  function pick(arr) { return arr[Math.floor(azarDelCompas() * arr.length)]; }
  function scaleFor(genreKey) {
    // ESCALA VIVA (reroll por canción): la secuencia 303 se piensa en la escala REAL
    // de la canción (el pool de goa/psy incluye arabic/harmonicMinor y el frigio fijo
    // se plegaba a otra escala perdiendo el contorno). El énfasis root/octava de la
    // secuencia se mantiene (es independiente de la escala).
    const live = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    if (live && Array.isArray(live.escala) && live.escala.length >= 5) return live.escala;
    const g = String(genreKey || '').toLowerCase();
    return ACID_SCALES[GENRE_SCALE[g] || 'phrygian'] || ACID_SCALES.phrygian;
  }

  // Estado de la secuencia (persiste y muta).
  const seqState = { genre: null, steps: null, bar: 0 };
  const STEPS = 16;

  // Construye una secuencia 303 de 16 pasos: muy root-heavy, con octavas, cromatismos
  // de paso (b2/b3) y slides. Cada paso: { deg, oct (bool), on (bool=suena), slide (bool=ligado largo) }.
  // CARÁCTER 303 POR RECETA: las recetas de acidFamily (reroll-song-variation)
  // traen un bloque `acid: { slide, oct, dens }` que moldea la secuencia — unas
  // canciones resbalan mucho (deep-acid), otras saltan octavas (hard-acid). Las
  // recetas de otras familias (trance/techno) no lo traen → valores clásicos.
  function acidCharacter() {
    const receta = (typeof window.getActiveSongRecipe === 'function' && window.getActiveSongRecipe()) || {};
    const cfg = receta.acid || {};
    const esGoa = String((window.state || {}).autoComposerGenre || '').toLowerCase() === 'goa';
    // EL GOA DE LA VIEJA ESCUELA CORRE EN SEMICORCHEAS (2026-12-11, el usuario: «los ritmos y melodías no parecen goa, es
    // más techno goa que goa»). Medido en 14 grabaciones de goa: 82-100 % de las semicorcheas llevan nota en los medios; la
    // línea de 303 de nuestras caras ácidas, 51 %. En `oldschool` la 303 vuelve a su línea corrida (sin la mitad de
    // densidad ni las notas estiradas del guau guau), con el chillido corto que ya recuperó en get-config.
    // `full-on` también (mismo día): su carta pide la 303 a 12-16 notas por compás y tocaba 6. `forest` NO: su carta
    // recoge el oído del usuario del 10-21, medido justo ahí (con 8 o más notas por compás era el «puy puy»).
    const lineaCorrida = esGoa && /^(oldschool|full-on)$/.test(String(receta.name || '').toLowerCase());
    return {
      // Goa: notas que se estiran de verdad (ver buildSequence y generateRhythmicPhrase).
      lineaCorrida,
      notasLargas: esGoa && !lineaCorrida,
      slideChance: Math.max(0, Math.min(0.6, Number(cfg.slide) || 0.2)),
      octChance: Math.max(0, Math.min(0.6, Number(cfg.oct) || 0.26)),
      // La mitad de densidad bajo «guau guau»: los pasos apagados se SUMAN a la nota anterior (generateRhythmicPhrase),
      // así que con la mitad de `on` el 303 toca notas de 2-4 pasos solas, sin tocar el generador.
      density: Math.max(0.4, Math.min(0.95, Number(cfg.dens) || 0.72)) * (clubQuiereGuauGuau() && !lineaCorrida ? 0.5 : 1),
    };
  }
  // GUAU GUAU, NO PUY PUY (2026-10-21, el usuario oyendo goa y acid: «muy puy puy puy, tiene que ser más guau guau»:
  // notas cortas y picadas, muchas, con el filtro cerrado → notas LARGAS con el filtro abriéndose y resonando, menos).
  // Medido en goa forest: lead 268 notas, 160 de UN paso; arp 125, todas de un paso. Knob: window.CLUB_GUAU_GUAU = false.
  function clubQuiereGuauGuau() {
    if (window.CLUB_GUAU_GUAU === false) return false;
    const generoVivo = String((window.state || {}).autoComposerGenre || '').toLowerCase();
    return /^(goa|psytrance|acid|trance)$/.test(generoVivo);
  }

  // LOS APOYOS DE LA CANCIÓN (2026-12-27, el usuario: «cuando llevas un rato oyendo siempre al final las melodías las reconoces»).
  // Las cuatro negras estaban obligadas en todas las canciones: la línea cambiaba de notas y de ataques sueltos, pero el
  // esqueleto era siempre el mismo. Una 303 programada a mano apoya donde quiere: cada canción trae sus apoyos y los
  // conserva hasta el final. El 1 está siempre. Las líneas corridas del goa siguen a negras: ahí todo lleva nota.
  const APOYOS = [[0, 4, 8, 12], [0, 3, 8, 11], [0, 6, 12], [0, 4, 10, 14], [0, 3, 6, 10, 13], [0, 6, 8, 14], [0, 5, 8, 13], [0, 3, 6, 12],
    [0, 7, 8, 12], [0, 4, 7, 11, 14], [0, 2, 8, 10], [0, 5, 10, 12], [0, 3, 7, 12], [0, 8, 11, 14]];
  function apoyosDeLaCancion() {
    const estado = window.state || {};
    if (!window.Semillas) return APOYOS[0];
    const tirada = window.Semillas.azar('apoyos-303', String(estado.autoComposerGenre || ''), Number(estado.autoComposerSongCounter) || 0)();
    return APOYOS[Math.floor(tirada * APOYOS.length)];
  }

  function buildSequence(scale) {
    const caracter = acidCharacter();
    const apoyos = caracter.lineaCorrida || caracter.notasLargas ? APOYOS[0] : apoyosDeLaCancion();
    // CAMINAR POR LA ESCALA (fix "psy = 1 sola nota"): antes los pulsos eran SIEMPRE root
    // y los offbeats ~44% root → colapsaba a 1-2 pitches. Un acid 303 real (el alemán y
    // el de Filadelfia) SÍ tiene línea melódica: camina la escala con paso conjunto y saltos,
    // anclando en root/quinta en los pulsos, con octavas y slides. Sigue hipnótico
    // (scale-bound, root-anchored) pero con recorrido.
    const melodico = true;
    const idxFifth = Math.max(1, scale.indexOf('5') >= 0 ? scale.indexOf('5') : 4);
    const steps = [];
    let idx = 0;                                    // índice en la escala (0 = root)
    for (let i = 0; i < STEPS; i += 1) {
      const isDown = apoyos.includes(i);            // apoyo de la canción (el pulso de negra, en la línea corrida)
      // NOTAS LARGAS DEL GOA (2026-10-25): con cada negra obligada, ninguna nota del 303 pasaba de 4 pasos — el goa
      // estira la nota sobre la media parte y la deja resbalar. Solo la 1 y la 3 anclan; la 2 y la 4 suenan a medias.
      const anclaFija = caracter.notasLargas ? (i % 8) === 0 : isDown;
      const on = anclaFija || azarDelCompas() < (caracter.notasLargas && isDown ? 0.5 : caracter.density);
      const r = azarDelCompas();
      if (!melodico) {
        // Comportamiento clásico root-heavy (opt-out).
        idx = isDown ? 0 : (r < 0.18 ? 1 : r < 0.34 ? 2 : r < 0.52 ? idxFifth : 0);
      } else if (isDown) {
        // Pulso: ancla mayormente en root, a veces quinta → contorno sin perder el pulso.
        idx = r < 0.62 ? 0 : (r < 0.84 ? idxFifth : idx);
      } else {
        // Offbeat: CAMINA la escala — paso conjunto, salto de 3ª, o reposo en root/quinta.
        if (r < 0.44) idx += (azarDelCompas() < 0.5 ? 1 : -1);       // paso conjunto
        else if (r < 0.64) idx += (azarDelCompas() < 0.5 ? 2 : -2);  // salto de 3ª
        else if (r < 0.82) idx = 0;                                // reposo en root
        else idx = idxFifth;                                       // quinta
      }
      idx = ((idx % scale.length) + scale.length) % scale.length;  // envolver en la escala
      const deg = scale[idx] || '1';
      // Saltos de octava (la chispa del acid): más en offbeats (oct por receta).
      const oct = on && azarDelCompas() < (isDown ? caracter.octChance * 0.5 : caracter.octChance);
      // Slides (legato): el TB-303 "resbala" entre notas (slide por receta).
      const slide = on && azarDelCompas() < caracter.slideChance;
      steps.push({ deg, oct, on, slide });
    }
    // Primer paso: root acentuado SÓLIDO (la firma del acid); ~30% salta a la octava.
    steps[0] = { deg: '1', oct: azarDelCompas() < 0.3, on: true, slide: false };
    return steps;
  }

  // Muta unos pocos pasos (la secuencia "se retuerce" despacio = hipnótico, no caótico).
  function mutate(steps, scale, amount) {
    const n = Math.max(1, Math.round(amount * 4)); // 1-4 pasos por compás
    for (let k = 0; k < n; k += 1) {
      const i = 1 + Math.floor(azarDelCompas() * (STEPS - 1)); // nunca el 0
      const s = steps[i];
      const die = azarDelCompas();
      if (die < 0.4) s.oct = !s.oct;                  // alterna octava
      else if (die < 0.7) s.slide = !s.slide;         // alterna slide
      else {
        // Cambia el grado a CUALQUIER nota de la escala viva (antes solo 5 grados fijos
        // → mutación pobre). Da movimiento melódico real al retorcerse la secuencia.
        s.deg = pick(scale.length ? scale : ['1']);
      }
    }
    return steps;
  }

  // ACENTOS DEL PATRÓN (2026-10-28, investigación de aparatos: Endless Acid Banger, Devil Fish). En la 303 el
  // acento es una fila más del patrón —un 30 % de las notas, caiga donde caiga—, no «el tiempo fuerte»: el
  // fraseo del acid sale de los acentos que caen a contratiempo, y su carga abre el filtro (src/audio/acento-303.js).
  // Se sacan de un dado APARTE, sembrado por canción, para no mover las notas que ya sorteaba la secuencia.
  const PROBABILIDAD_DE_ACENTO = 0.3;
  function acentosDeLaCancion(songSeed, genreKey) {
    let semilla = (Math.imul(Number(songSeed) || 0, 2654435761) ^ String(genreKey || '').length * 40503) >>> 0;
    const dado = () => {
      semilla = (semilla + 0x6D2B79F5) >>> 0;
      let mezcla = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
      mezcla = (mezcla + Math.imul(mezcla ^ (mezcla >>> 7), 61 | mezcla)) ^ mezcla;
      return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
    };
    return Array.from({ length: STEPS }, (_, paso) => paso === 0 || dado() < PROBABILIDAD_DE_ACENTO);
  }

  // LOS ACENTOS QUE GIRAN (2026-11-17, «hipnosis por proceso fuera de techno»; ver proceso-de-techno.js). En acid la
  // línea de la 303 es la identidad y no se toca; lo que gira es su fila de ACENTOS. La línea se repite por bloques de
  // cuatro compases con el acento clavado en las mismas notas: el filtro se abría siempre en el mismo sitio. Esta fila
  // mide 5, 6 o 7 pasos según la canción y se lee con el paso ABSOLUTO: cada compás el filtro se abre en otra nota de
  // la MISMA secuencia y vuelve a cuadrar con el tiempo fuerte a los 5, 3 o 7 compases — el truco de programar acentos
  // y notas con longitudes distintas. La pide quien escribe la línea (generarLinea303) y solo para el género acid.
  let filaQueGira = { semilla: null, fila: null };
  function acentoQueGiraEn(pasoAbsoluto) {
    const songSeed = (typeof state !== 'undefined' && state) ? (Number(state.autoComposerSongCounter) || 0) : 0;
    if (filaQueGira.semilla !== songSeed || !filaQueGira.fila) {
      let semilla = (Math.imul(songSeed + 17, 2246822519) ^ 0x51ED270B) >>> 0;
      const dado = () => {
        semilla = (semilla + 0x6D2B79F5) >>> 0;
        let mezcla = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
        mezcla = (mezcla + Math.imul(mezcla ^ (mezcla >>> 7), 61 | mezcla)) ^ mezcla;
        return ((mezcla ^ (mezcla >>> 14)) >>> 0) / 4294967296;
      };
      const longitud = [5, 6, 7][Math.floor(dado() * 3)];
      // El ancla en el 0 (se oye girar) y un acento más, nunca pegado al ancla: dos de 5-7 es el 30 % de siempre.
      const segundo = 2 + Math.floor(dado() * (longitud - 3));
      filaQueGira = { semilla: songSeed, fila: Array.from({ length: longitud }, (_, paso) => paso === 0 || paso === segundo) };
    }
    const fila = filaQueGira.fila;
    return fila[((Math.round(Number(pasoAbsoluto) || 0) % fila.length) + fila.length) % fila.length];
  }

  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    if (window.ACID_SEQUENCE_ENABLED === false) return null;
    const config = options || {};
    azarDelCompas = (window.AZAR_SEMBRADO !== false && window.Semillas)
      ? window.Semillas.dadoDelCompas('acid', String(genreKey || ''), config.voice, config.absBar) : Math.random;
    const barDuration = Math.max(2, Number(config.barDuration) || 16);
    const desarrollo = Math.max(0, Math.min(1, Number(config.development) || 0));
    const scale = scaleFor(genreKey);

    // Reset por CANCIÓN (no solo por género): el seqState persistía por género → entre
    // canciones de hardtechno la secuencia NUNCA se reiniciaba ("siempre empieza por la
    // misma y se repite"). Con el songSeed (autoComposerSongCounter del reroll por canción),
    // cada canción nueva reconstruye una secuencia 303 DISTINTA.
    const songSeed = (typeof state !== 'undefined' && state) ? (Number(state.autoComposerSongCounter) || 0) : 0;
    if (seqState.genre !== genreKey || seqState.songSeed !== songSeed || !Array.isArray(seqState.steps)) {
      seqState.steps = buildSequence(scale);
      seqState.genre = genreKey;
      seqState.songSeed = songSeed;
      seqState.bar = 0;
      seqState.acentos = acentosDeLaCancion(songSeed, genreKey);
    } else {
      // Mutación leve cada compás; más fuerte hacia el clímax (development).
      seqState.steps = mutate(seqState.steps, scale, 0.25 + desarrollo * 0.5);
      seqState.bar += 1;
      // Cada 8 compases, renovar para no estancarse del todo.
      if (seqState.bar % 8 === 0) seqState.steps = buildSequence(scale);
    }

    // Construir degrees + durations colapsando los pasos "off" en el slide/duración previa.
    const stepDur = barDuration / STEPS;
    const degrees = [];
    const durations = [];
    const accents = [];
    // SLIDE DE PITCH REAL: hasta ahora el slide solo ALARGABA la nota (el ligado),
    // pero el deslizamiento de afinación — LA seña del TB-303 — nunca llegaba a la
    // síntesis. Ahora la nota SIGUIENTE a un slide lleva sufijo '~' (como la octava
    // usa '^'): symbolic-composer lo convierte en note.slideFromMidi y la voz synth
    // desliza la frecuencia desde la nota anterior (trigger-one-shot).
    let slidePendiente = false;
    for (let i = 0; i < STEPS; i += 1) {
      const s = seqState.steps[i];
      if (s.on) {
        degrees.push((s.oct ? `${s.deg}^` : s.deg) + (slidePendiente ? '~' : ''));
        accents.push(Boolean(seqState.acentos && seqState.acentos[i]));
        // EL SLIDE LIGA SIN COMERSE TIEMPO, EN TODOS (2026-11-10). Antes el slide doblaba la nota y, como cada paso ya
        // aporta el suyo, el compás sumaba 19 o 20 semicorcheas; la normalización de abajo lo encogía a 16 y TODAS las
        // notas quedaban fuera de la rejilla (pasos de 0,84 o 0,8: una 303 en 19 contra 16, distinta según cuántos
        // slides tocaran). Medido en las grabaciones de acid: el lead de AcidSequenceGenerator con inicios en 0,84 ·
        // 1,68 · 3,37… contra el arp y el bombo en la rejilla. En goa ya se había quitado por otro síntoma (encogía las
        // notas largas: 86 → 36). Una 303 es un secuenciador: el slide mantiene la puerta abierta hasta la nota
        // siguiente, no alarga el paso. El ligado lo lleva la '~' de la siguiente; el paso apagado sigue sumándose.
        durations.push(stepDur);
        slidePendiente = Boolean(s.slide);
      } else if (durations.length) {
        // paso en silencio → extiende la nota anterior (sostén/ligado del 303).
        durations[durations.length - 1] += stepDur;
      } else {
        degrees.push('1');
        durations.push(stepDur);
        accents.push(true);
      }
    }
    // Normalizar para que sumen exactamente barDuration.
    const sum = durations.reduce((a, b) => a + b, 0) || barDuration;
    if (sum !== barDuration) {
      const f = barDuration / sum;
      for (let i = 0; i < durations.length; i += 1) durations[i] *= f;
    }
    const tokens = degrees.map((g, i) => `${g}:${durations[i].toFixed(2)}`);
    return { tokens, degrees, durations, accents, totalDuration: barDuration };
  }

  function generatePhrase(genreKey, chordSymbol, options) {
    const length = Math.max(1, Math.min(64, Number(options && options.length) || 8));
    return generateRhythmicPhrase(genreKey, chordSymbol, { barDuration: length * 2 }).degrees.slice(0, length);
  }

  function toMidi(degree, chordSymbol, keyRootMidi) {
    const root = Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
    const limpio = String(degree).replace(/~$/, '');   // sufijo '~' = entra deslizando (slide 303)
    const oct = /\^$/.test(limpio);                    // sufijo '^' = octava arriba
    const base = limpio.replace(/\^$/, '');
    const semis = DEGREE_SEMITONES[base];
    return root + (semis != null ? semis : 0) + (oct ? 12 : 0);
  }

  window.AcidSequenceGenerator = {
    isReady: () => window.ACID_SEQUENCE_ENABLED !== false,
    generateRhythmicPhrase,
    generatePhrase,
    acentoQueGiraEn,
    toMidi,
    ACID_SCALES,
    GENRE_SCALE,
  };
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AcidSequence] cargado (secuenciador 303 para goa/psy/acid)');
})();
