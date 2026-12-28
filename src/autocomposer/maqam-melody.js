/**
 * MaqamMelodyGenerator — generador de melodía árabe CANÓNICO (Fase C).
 *
 * Gemelo idiomático de JazzMelodyGenerator pero MODAL en vez de armónico: la
 * música árabe no se construye sobre acordes sino sobre el recorrido (sayr) de un
 * maqam. Genera frases caminando por la escala del maqam con movimiento conjunto
 * (por pasos), reposando en las notas de reposo (qarar=tónica, ghammaz=grado
 * dominante del maqam), enfatizando el grado de color (la 2ª/3ª neutral) y con
 * ornamentación/melisma (notas rápidas de adorno) típica del taqsim.
 *
 * Los grados son strings relativos a la tónica ('1','b2','b3','4'...). El cuarto
 * de tono real lo aplica la capa de voz (trigger-one-shot) según el maqam —
 * aquí solo se produce el grado de la escala de 12 semitonos base. Ver
 * [[maqam-tuning]] (window.MaqamTuning).
 *
 * API compatible con MelodyNgramSampler / JazzMelodyGenerator:
 *   isReady(), generateRhythmicPhrase(genre, chord, opts), generatePhrase(...), toMidi(...)
 * Opt-out: window.MAQAM_MELODY_ENABLED = false.
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 27 tiradas de este archivo eligen QUÉ nota y QUÉ figura;
  // con Math.random la canción del enlace ?n= no se repetía. Cada frase toma el dado de su compás
  // (Semillas.dadoDelCompas). Knob: AZAR_SEMBRADO = false → Math.random como antes.
  let azarDelCompas = Math.random;

  // Semitonos de cada grado sobre la tónica (mismo convenio que JazzMelodyGenerator).
  const DEGREE_SEMITONES = {
    '1': 0, 'b2': 1, '2': 2, 'b3': 3, '3': 4, '4': 5, '#4': 6, 'b5': 6,
    '5': 7, 'b6': 8, '6': 9, 'b7': 10, '7': 11,
  };

  /**
   * Perfil idiomático por maqam:
   *   gradosEscala  — grados ordenados de la escala (octava de la tónica)
   *   gradosReposo  — dónde reposan las frases (qarar y ghammaz)
   *   gradoColor    — grado característico a enfatizar (el del cuarto de tono)
   * La escala base coincide con MaqamTuning.MAQAM_DEFINITIONS para que la
   * microafinación caiga en los grados correctos.
   */
  const MAQAM_PROFILES = {
    // Bayati (base frigia): jins inferior 1-b2-b3-4; ghammaz en la 4ª (a veces 5ª).
    bayati: {
      gradosEscala: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],
      gradosReposo: ['1', '4'],
      gradoColor: 'b2',
    },
    // Rast (base mayor): reposa en 1 y 5; color en la 3ª (neutral por microafinación).
    rast: {
      gradosEscala: ['1', '2', '3', '4', '5', '6', '7'],
      gradosReposo: ['1', '5'],
      gradoColor: '3',
    },
    // Saba (base frigia, melancólico): muy centrado en el tetracordo inferior.
    saba: {
      gradosEscala: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],
      gradosReposo: ['1', 'b3'],
      gradoColor: 'b2',
    },
    // Hijaz (frigio dominante): la 2ª aumentada b2→3 es la firma.
    hijaz: {
      gradosEscala: ['1', 'b2', '3', '4', '5', 'b6', '7'],
      gradosReposo: ['1', '4'],
      gradoColor: 'b2',
    },
    // Nahawand (menor armónico): equivalente al menor occidental.
    nahawand: {
      gradosEscala: ['1', '2', 'b3', '4', '5', 'b6', '7'],
      gradosReposo: ['1', '5'],
      gradoColor: 'b3',
    },
    // Kurd (frigio): reposa en 1 y 4.
    kurd: {
      gradosEscala: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],
      gradosReposo: ['1', '4'],
      gradoColor: 'b2',
    },
    // === RAGAS (India) — mismo motor modal; el carácter lo dan escala+reposos ===
    // Bhairav: Sa(1) y Pa(5) como reposo (vadi/samvadi), color en el re komal (b2).
    bhairav: {
      gradosEscala: ['1', 'b2', '3', '4', '5', 'b6', '7'],
      gradosReposo: ['1', '5', '4'],
      gradoColor: 'b2',
    },
    // Kafi (dórico): reposa en 1 y 5; color en la 3ª menor (ga komal).
    kafi: {
      gradosEscala: ['1', '2', 'b3', '4', '5', '6', 'b7'],
      gradosReposo: ['1', '5'],
      gradoColor: 'b3',
    },
    // Bhairavi (frigio): reposa en 1 y 4; color en el re komal (b2).
    bhairavi: {
      gradosEscala: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],
      gradosReposo: ['1', '4'],
      gradoColor: 'b2',
    },
  };

  // Patrones rítmicos con sabor árabe (cada uno suma 16 steps de 16avos). Incluyen
  // melisma: rachas de semicorcheas (1) que adornan, típicas del fraseo de oud/ney.
  const RITMOS_MAQAM = [
    [2, 2, 2, 2, 2, 2, 2, 2],
    [3, 1, 2, 2, 3, 1, 2, 2],
    [2, 1, 1, 2, 2, 1, 1, 2, 4],   // BUG CORREGIDO: sumaba 14 (no 16) → el guard lo descartaba SIEMPRE y caía a corcheas planas
    [4, 2, 2, 4, 2, 2],
    [1, 1, 2, 2, 2, 2, 1, 1, 4],
    [3, 1, 4, 2, 2, 4],
    [2, 2, 1, 1, 2, 2, 2, 4],
    [6, 2, 2, 2, 4],
    // Más vocabulario rítmico (variedad/"un poco más"): rachas de melisma
    // (semicorcheas seguidas) y reposos largos típicos del taqsim de oud/ney.
    [1, 1, 1, 1, 2, 2, 4, 4],          // arranque melismático + reposo
    [2, 2, 4, 1, 1, 1, 1, 4],          // frase + floreo rápido
    [4, 1, 1, 1, 1, 2, 2, 4],          // reposo, racha, cadencia
    [1, 1, 1, 1, 1, 1, 2, 2, 2, 4],    // melisma denso (clímax)
    [3, 3, 2, 2, 3, 3],                // tresillos largos (balanceo)
    [2, 1, 1, 1, 1, 2, 2, 2, 4],       // adorno medio
    [8, 1, 1, 2, 4],                   // nota tenida + respuesta
    [4, 4, 1, 1, 1, 1, 4],             // pregunta-respuesta con floreo
  ];

  // LOS RITMOS SON DE LA CANCIÓN (2026-12-27): con estos dieciséis para todas, dos de cada tres compases de la melodía india
  // llevaban un ritmo que ya sonaba en otra canción. Cada una arma los suyos uniendo dos mitades del mismo idioma y se los
  // queda; van de más ralo a más melismático porque quien elige (generateRhythmicPhrase) cuenta con que los últimos corran.
  const MITADES_MAQAM = [[8], [4, 4], [6, 2], [2, 6], [3, 5], [4, 2, 2], [2, 2, 4], [3, 3, 2], [3, 2, 3], [2, 4, 2], [3, 1, 4], [4, 3, 1], [1, 3, 4],
    [2, 2, 2, 2], [3, 1, 2, 2], [2, 1, 1, 4], [1, 1, 2, 4], [4, 1, 1, 2], [2, 3, 1, 2], [2, 1, 1, 2, 2], [1, 1, 2, 2, 2], [2, 2, 1, 1, 2], [3, 1, 1, 1, 2],
    [1, 1, 1, 1, 4], [4, 1, 1, 1, 1], [1, 1, 1, 1, 2, 2], [2, 2, 1, 1, 1, 1], [1, 1, 2, 1, 1, 2], [2, 1, 1, 1, 1, 2]];
  let ritmosGuardados = { clave: '', valor: null };
  function ritmosDeLaCancion(generoClave) {
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    const clave = `${generoClave}|${cancion}`;
    if (ritmosGuardados.clave === clave) return ritmosGuardados.valor;
    if (!window.Semillas) return RITMOS_MAQAM;
    const azar = window.Semillas.azar('ritmos-de-maqam', generoClave, cancion);
    const mitad = () => MITADES_MAQAM[Math.floor(azar() * MITADES_MAQAM.length)];
    const distintos = new Map();
    for (let intento = 0; intento < 60 && distintos.size < RITMOS_MAQAM.length; intento += 1) {
      const ritmo = mitad().concat(mitad());
      if (ritmo.length >= 3 && ritmo.length <= 10) distintos.set(ritmo.join(), ritmo);
    }
    ritmosGuardados = { clave, valor: [...distintos.values()].sort((uno, otro) => uno.length - otro.length) };
    return ritmosGuardados.valor;
  }

  function pickRandom(array) {
    return array[Math.floor(azarDelCompas() * array.length)];
  }

  // ── DESARROLLO MOTÍVICO ──────────────────────────────────────────────────
  // Antes cada frase era una caminata aleatoria → oscilaba entre 2 grados pegados
  // a la tónica ("42,41,42,41...", sin evolución). Ahora se genera un MOTIVO (una
  // célula de pasos por la escala con forma reconocible) y se DESARROLLA entre
  // frases: enunciado, secuencia (transposición), inversión y retrógrado — el
  // material temático evoluciona como en un taqsim real.
  // ESTADO POR VOZ (auditoría 07-17): antes era UN objeto de módulo compartido —
  // dos voces árabes (oud lead + ney counterline) entrelazaban sus frases, y los 4
  // candidatos del GA por compás avanzaban el reloj de frase 4× por compás real.
  const motifStates = {};
  function getMotifState(voice) {
    const clave = String(voice || 'lead');
    if (!motifStates[clave]) {
      motifStates[clave] = { contour: null, phrasesSinceNew: 0, transpose: 0, vidaMotivo: 0 };
    }
    return motifStates[clave];
  }

  function generarContornoMotivo() {
    const longitud = 3 + Math.floor(azarDelCompas() * 3); // 3..5 pasos
    const contorno = [];
    for (let i = 0; i < longitud; i += 1) {
      const r = azarDelCompas();
      // Mayormente conjunto (±1), algún salto de 3ª (±2) y de 4ª (±3) ocasional.
      const paso = r < 0.6 ? 1 : (r < 0.85 ? 2 : 3);
      contorno.push(azarDelCompas() < 0.5 ? -paso : paso);
    }
    return contorno;
  }

  // Devuelve el contorno de pasos a usar en ESTA frase, desarrollando el motivo.
  // Recibe el estado de SU voz (ver getMotifState).
  function siguienteContornoMotivo(ms, desarrollo) {
    ms.phrasesSinceNew += 1;
    // Vida del motivo: 2-4 frases antes de presentar uno nuevo (a más desarrollo,
    // motivos un pelín más largos para que el oyente los reconozca).
    if (!ms.contour || ms.phrasesSinceNew > ms.vidaMotivo) {
      ms.contour = generarContornoMotivo();
      ms.phrasesSinceNew = 0;
      ms.transpose = 0;
      // REVERTIDO (2026-08-17, el mismo día, tras oírlo). Por la mañana se cableó
      // `desarrollo` para alargar la vida del motivo a 2..5 frases, siguiendo lo que
      // prometía el comentario de arriba. Pero alargarlo es MÁS REPETICIÓN, y el usuario
      // oyó justo eso: "lo de que arabic estaba casi perfecto ya no es así". El valor
      // 2..4 es el que estaba validado de oído. `desarrollo` vuelve a no usarse aquí a
      // propósito: si algún día se quiere, que se pruebe A SOLAS y escuchando.
      ms.vidaMotivo = 2 + Math.floor(azarDelCompas() * 3); // 2..4
      return ms.contour.slice();
    }
    // Desarrollo del motivo existente.
    const base = ms.contour;
    const dado = azarDelCompas();
    if (dado < 0.4) {
      // Secuencia: mismo contorno arrancando un grado más arriba/abajo.
      ms.transpose += (azarDelCompas() < 0.5 ? 1 : -1);
      return base.slice();
    }
    if (dado < 0.62) return base.map((s) => -s);          // inversión
    if (dado < 0.78) return base.slice().reverse();        // retrógrado
    if (dado < 0.9) return base.map((s) => -s).reverse();  // retrógrado-inverso
    return base.slice();                                   // re-enunciado literal
  }

  function getMaqamProfile(genreKey) {
    let nombreMaqam = null;
    if (window.MaqamTuning && typeof window.MaqamTuning.getGenreMaqamName === 'function') {
      nombreMaqam = window.MaqamTuning.getGenreMaqamName(genreKey);
    }
    return MAQAM_PROFILES[nombreMaqam] || MAQAM_PROFILES.bayati;
  }

  // (elegirSiguienteGrado eliminada 07-18: ~45 líneas de sayr que NADIE llamaba —
  // auditoría 07-17. El paseo real vive dentro de generateRhythmicPhrase con el
  // contorno del motivo; si se quiere recuperar el sayr por perfil, git log.)

  function generateRhythmicPhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    azarDelCompas = (window.AZAR_SEMBRADO !== false && window.Semillas)
      ? window.Semillas.dadoDelCompas('maqam', String(genreKey || ''), config.voice, config.absBar) : Math.random;
    const barDuration = Math.max(1, Number(config.barDuration) || 16);
    const perfil = getMaqamProfile(genreKey);
    const escala = perfil.gradosEscala;
    // development (0..1): grado de desarrollo del taqsim a lo largo de la canción.
    // 0 = exposición en el tetracordo grave, poco adorno; 1 = clímax en registro
    // alto del maqam, melisma denso.
    const desarrolloRaw = Number(config.development);
    const desarrollo = Number.isFinite(desarrolloRaw) ? Math.max(0, Math.min(1, desarrolloRaw)) : 0;

    // Ritmo: a más desarrollo, mayor probabilidad del patrón más adornado (los
    // últimos RITMOS_MAQAM son más melismáticos = rachas de semicorcheas).
    const ritmos = ritmosDeLaCancion(String(genreKey || '').toLowerCase());
    let indiceRitmo = Math.floor(azarDelCompas() * ritmos.length);
    if (azarDelCompas() < desarrollo) {
      indiceRitmo = Math.max(indiceRitmo, Math.floor((0.4 + desarrollo * 0.6) * (ritmos.length - 1)));
    }
    // TAQSIM EN EXPOSICIÓN (Lote 3 largo): las primeras frases del taqsim son RALAS —
    // notas tenidas que enuncian el maqam y respiran (el melisma denso es del clímax).
    // Con desarrollo bajo, la receta taqsim elige solo patrones espaciosos; el rubato
    // ancho lo pone melodic-agogics (TAQSIM_RUBATO) sobre estas notas largas.
    const RITMOS_TAQSIM_RALOS = [0, 1, 2, 3, 4];   // van ordenados por número de notas: los cinco más espaciosos
    if ((desarrollo < 0.4)
        && String(window.state?.autoComposerSongRecipe?.name || '').toLowerCase() === 'taqsim') {
      indiceRitmo = RITMOS_TAQSIM_RALOS[Math.floor(azarDelCompas() * RITMOS_TAQSIM_RALOS.length)];
    }
    let durations = ritmos[indiceRitmo].slice();
    let durationSum = durations.reduce((sum, value) => sum + value, 0);
    if (durationSum !== barDuration) {
      durations = [];
      let remaining = barDuration;
      while (remaining > 0) {
        const note = remaining >= 2 ? 2 : remaining;
        durations.push(note);
        remaining -= note;
      }
    }

    // Generar grados aplicando el MOTIVO (con desarrollo entre frases) caminando
    // por la escala. El arranque depende del desarrollo (exposición cerca del
    // qarar, desarrollo sobre el ghammaz) + la transposición de la secuencia.
    // FRASE DE VARIOS COMPASES: la línea CONTINÚA entre compases (sigue por la
    // escala desde donde acabó el anterior) y solo CADENCIA al final de la frase
    // (cada 3-4 compases), en vez de resolver en la tónica cada compás. Antes cada
    // compás era una frasecita cerrada → "dos frases cortas que se repiten".
    const ms = getMotifState(config.voice);
    const absBar = Number(config.absBar);
    if (Number.isFinite(absBar) && ms.lastAbsBar === absBar) {
      // MISMO compás re-generado (candidatos del GA, 4 por compás): NO avanzar el
      // reloj de frase — restaurar el punto de arranque para que todos los candidatos
      // partan del mismo sitio. Antes el reloj corría 4× por compás real → el arco
      // "sube en la 1ª mitad, baja en la 2ª" iba desincronizado del tiempo musical.
      ms.barInPhrase = ms.barInPhraseAlArrancar || ms.barInPhrase || 1;
      ms.lastIndex = ms.lastIndexAlArrancar;
    } else {
      ms.lastAbsBar = Number.isFinite(absBar) ? absBar : null;
      ms.barInPhrase = (ms.barInPhrase || 0) + 1;
      if (!ms.phraseLength || ms.barInPhrase > ms.phraseLength) {
        ms.phraseLength = 3 + Math.floor(azarDelCompas() * 2); // 3-4 compases
        // IDIOMA DE LA CARA (2026-09-09): la jumla de una cara íntima es más corta y la de una
        // épica más larga; el capado a la ventana de abajo sigue mandando.
        if (window.IdiomaDeLaCara) ms.phraseLength = window.IdiomaDeLaCara.largoDeFrase(ms.phraseLength);
        // LA JUMLA REMATA EN QAFLA DENTRO DE LA VENTANA (2026-07-31, lección de la
        // falseta): la frase elegía 3-4 compases sin conocer la ventana del clip — la
        // qafla (la cadencia que hace taqsim al taqsim) podía quedar fuera y el loop
        // repetía la jumla abierta. La frase nueva se capa a los compases restantes.
        const restantesVentana = Number(config.barsRestantesEnClip);
        if (Number.isFinite(restantesVentana) && restantesVentana >= 1 && restantesVentana < ms.phraseLength) {
          ms.phraseLength = Math.max(1, Math.floor(restantesVentana));
        }
        ms.barInPhrase = 1;
        ms.lastIndex = null;      // frase nueva: arranque fresco
        ms.pasoDelMotivo = 0;     // el motivo se enuncia desde su primera célula
        // El contorno se DESARROLLA una vez por frase nueva (enunciado → secuencia →
        // inversión → retrógrado), no por compás ni por candidato del GA.
        ms.contornoFraseActual = siguienteContornoMotivo(ms, desarrollo);
      }
      ms.barInPhraseAlArrancar = ms.barInPhrase;
      ms.lastIndexAlArrancar = ms.lastIndex;
    }
    if (!Array.isArray(ms.contornoFraseActual) || !ms.contornoFraseActual.length) {
      ms.contornoFraseActual = siguienteContornoMotivo(ms, desarrollo);
    }
    const esUltimoCompasDeFrase = ms.barInPhrase >= ms.phraseLength;

    // ── RAGA: PAKAD Y TIHAI (2026-09-03, dictamen india: "el sitar toca una escala; un
    // raga es una gramática") ──────────────────────────────────────────────────────────
    // Un raga no es su escala: es su PAKAD, la frase característica que lo identifica en
    // dos compases, y su forma de cerrar, el TIHAI (una célula repetida tres veces que
    // aterriza en el sam). Aquí, en india: la frase abre con el pakad del raga vivo (que
    // además siembra el motivo) y, con desarrollo, cierra con tihai.
    if ((/^indian$/.test(String(genreKey || '').toLowerCase())) && barDuration === 16) {
      const nombreRaga = (window.MaqamTuning && typeof window.MaqamTuning.getGenreMaqamName === 'function')
        ? String(window.MaqamTuning.getGenreMaqamName(genreKey) || '').toLowerCase() : '';
      const PAKAD_POR_RAGA = {
        // Bhairav: S G M P, G M d P — el ascenso a Pa y la vuelta con el dha komal.
        bhairav:  { g: ['1', '3', '4', '5', '3', '4', 'b6', '5'], d: [2, 2, 2, 3, 1, 2, 2, 2] },
        // Kafi: S R g M P, M g R S — la frase romántica que sube y baja por el ga komal.
        kafi:     { g: ['1', '2', 'b3', '4', '5', '4', 'b3', '2', '1'], d: [2, 2, 2, 2, 3, 1, 1, 1, 2] },
        // Bhairavi: S r g M P d P M g r S — devocional, todo komal, cierra en Sa.
        bhairavi: { g: ['1', 'b2', 'b3', '4', '5', 'b6', '5', '4', 'b3', 'b2', '1'], d: [1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 2] },
      };
      const pakad = PAKAD_POR_RAGA[nombreRaga];
      if (pakad && ms.barInPhrase === 1 && !esUltimoCompasDeFrase && azarDelCompas() < 0.6) {
        const pg = pakad.g.filter((g) => escala.includes(g));
        const pd = pakad.d.slice(0, pg.length);
        const suma = pd.reduce((a, b) => a + b, 0);
        if (pg.length >= 4 && suma <= barDuration) {
          if (suma < barDuration) pd[pd.length - 1] += barDuration - suma;   // el reposo final absorbe el resto
          ms.lastIndex = Math.max(0, escala.indexOf(pg[pg.length - 1]));
          return { tokens: pg.map((g, i) => `${g}:${pd[i]}`), degrees: pg, durations: pd, totalDuration: barDuration };
        }
      }
      if (esUltimoCompasDeFrase && desarrollo > 0.45 && azarDelCompas() < 0.7) {
        // Tihai: célula [color, vecina, Sa] tres veces (1+1+2) = 12 pasos, y Sa sostenido 4.
        const color = perfil.gradoColor && escala.includes(perfil.gradoColor) ? perfil.gradoColor : escala[1];
        const vecina = escala[Math.min(escala.length - 1, Math.max(1, escala.indexOf(color) + 1))];
        const tg = []; const td = [];
        for (let k = 0; k < 3; k += 1) { tg.push(color, vecina, '1'); td.push(1, 1, 2); }
        tg.push('1'); td.push(barDuration - 12);
        ms.lastIndex = 0;
        return { tokens: tg.map((g, i) => `${g}:${td[i]}`), degrees: tg, durations: td, totalDuration: barDuration };
      }
    }

    // TAAN (estilo qawwali pakistaní): racha melismática ASCENDENTE
    // que sube volando por la escala con semicorcheas y termina arriba (el "vuelo"
    // extático). Más probable en secciones de subida (desarrollo alto). No sustituye
    // el compás de cadencia (ahí la frase resuelve).
    const topIdx = escala.length - 1;
    // SAYR (سير, "el recorrido") — la trayectoria idiomática del maqam a lo largo de la
    // PIEZA: no se vaga por toda la octava desde el principio. Se EXPONE en el jins grave
    // (tetracordo 1→4/5, cerca del qarar) y se va ABRIENDO el registro hacia el ghammaz y
    // el awj (agudo) conforme la canción se desarrolla → el maqam "asciende" gradualmente,
    // el rasgo que hace que un taqsim SUENE a taqsim y no a caminata modal. El piso queda
    // siempre en el qarar (grave).
    const techoSayr = desarrollo < 0.34 ? Math.min(topIdx, 4)        // exposición: hasta la 5ª (jins grave)
        : desarrollo < 0.67 ? Math.min(topIdx, 5)       // desarrollo: hasta la 6ª
          : topIdx;                                    // clímax: octava completa (awj agudo)
    if (!esUltimoCompasDeFrase && azarDelCompas() < (0.04 + desarrollo * 0.12)) {
      const tdur = [];
      let rem = barDuration;
      while (rem > 2) { tdur.push(1); rem -= 1; }   // rachas de semicorcheas
      if (rem > 0) tdur.push(rem);                  // pico algo más sostenido
      const tdeg = [];
      let idx = Number.isFinite(ms.lastIndex)
        ? Math.max(0, Math.min(techoSayr, ms.lastIndex))
        : Math.floor(azarDelCompas() * 2);            // arranca grave si es frase nueva
      let dir = 1;
      for (let i = 0; i < tdur.length; i += 1) {
        tdeg.push(escala[Math.max(0, Math.min(techoSayr, idx))]);
        // RUN melismático REAL: avanza en la dirección actual y REBOTA en los
        // extremos (sube por toda la octava y BAJA), con floreo de vecina ocasional.
        // Antes oscilaba 2-3 notas en el pico → "cae a cuatro notas que se repiten".
        if (i % 4 === 3 && azarDelCompas() < 0.4) idx -= dir;  // floreo (paso atrás)
        else idx += dir;
        if (idx >= techoSayr) { idx = techoSayr; dir = -1; } // arriba (techo del sayr) → baja
        if (idx <= 0) { idx = 0; dir = 1; }                  // abajo → sube
      }
      ms.lastIndex = Math.max(0, Math.min(techoSayr, idx));
      const ttokens = tdeg.map((d, i) => `${d}:${tdur[i]}`);
      return { tokens: ttokens, degrees: tdeg, durations: tdur, totalDuration: barDuration };
    }

    // ── TARAB (طرب): el ÉXTASIS por INSISTENCIA en el ghammaz antes de resolver ──────
    // En el compás de CADENCIA de frase, con la pieza ya desarrollada, el intérprete RONDA
    // el ghammaz (grado pivote) con su vecina superior — insiste, TENSA (el "sabka") — y
    // LUEGO cae al qarar (tónica grave): la liberación catártica que define el tarab. Es una
    // insistencia CONTROLADA y deliberada (≠ la oscilación accidental que el anti-oscilación
    // de más abajo evita) — tensión que se acumula y RESUELVE, no un bucle inerte. Solo en
    // cadencias de clímax, y no siempre.
    const ghammazGrado = perfil.gradosReposo[perfil.gradosReposo.length - 1] || '5';
    if (esUltimoCompasDeFrase && desarrollo > 0.55
        && azarDelCompas() < (0.3 + desarrollo * 0.45)) {
      const idxQarar = Math.max(0, escala.indexOf(perfil.gradosReposo.includes('1') ? '1' : perfil.gradosReposo[0]));
      const idxGh = Math.max(idxQarar + 1, Math.min(techoSayr, escala.indexOf(ghammazGrado)));
      const idxSup = Math.min(techoSayr, idxGh + 1);        // vecina superior = la tensión
      const seqIdx = [idxGh, idxSup, idxGh, idxSup, idxGh]; // rondar/insistir en el pivote
      const seqDur = [2, 1, 1, 2, 2];
      for (let d = idxGh - 1; d > idxQarar; d -= 1) {        // descenso resolutivo por pasos
        seqIdx.push(d); seqDur.push(1);
      }
      seqIdx.push(idxQarar);                                 // …hasta el qarar (liberación)
      const sumaParcial = seqDur.reduce((s, v) => s + v, 0);
      seqDur.push(Math.max(2, barDuration - sumaParcial));   // reposo LARGO en la tónica
      // Cuadrar el compás sin sacrificar el qarar: recortar primero su reposo, luego el círculo.
      let total = seqDur.reduce((s, v) => s + v, 0);
      if (total > barDuration) {
        seqDur[seqDur.length - 1] = Math.max(1, seqDur[seqDur.length - 1] - (total - barDuration));
        total = seqDur.reduce((s, v) => s + v, 0);
      }
      while (total > barDuration && seqIdx.length > 2) {
        seqIdx.shift(); total -= seqDur.shift();
      }
      const tdeg = seqIdx.map((i) => escala[Math.max(0, Math.min(topIdx, i))]);
      ms.lastIndex = idxQarar;                               // resuelto en casa
      const ttok = tdeg.map((d, i) => `${d}:${seqDur[i]}`);
      return { tokens: ttok, degrees: tdeg, durations: seqDur, totalDuration: seqDur.reduce((s, v) => s + v, 0) };
    }

    const degrees = [];
    let accumulated = 0;
    const ultimoIndice = escala.length - 1;
    const indiceGhammaz = Math.max(0, escala.indexOf('5'));
    // El contorno de ESTA frase ya está desarrollado en el reloj de arriba (una vez
    // por frase nueva). Antes se llamaba aquí cada compás/candidato Y se descartaba.
    const contorno = ms.contornoFraseActual;
    // Arranque: CONTINUAR desde donde acabó el compás anterior (línea de largo
    // recorrido); si es frase nueva, arrancar según desarrollo + transposición.
    let indiceActual = Number.isFinite(ms.lastIndex)
      ? Math.max(0, Math.min(ultimoIndice, ms.lastIndex))
      : Math.max(0, Math.min(ultimoIndice, Math.round(desarrollo * indiceGhammaz) + (ms.transpose || 0)));
    let penultimoIndice = -1;  // nota de hace dos pasos (para el anti-oscilación)
    for (let index = 0; index < durations.length; index += 1) {
      const esTiempoFuerte = accumulated % 4 === 0;
      const esFinalCompas = index === durations.length - 1;
      let grado;
      if (esFinalCompas && esUltimoCompasDeFrase) {
        // Cadencia de FRASE (solo cada 3-4 compases): reposar.
        grado = (desarrollo > 0.6 && perfil.gradosReposo.length > 1 && azarDelCompas() < desarrollo)
          ? perfil.gradosReposo[perfil.gradosReposo.length - 1]
          : (perfil.gradosReposo.includes('1') ? '1' : perfil.gradosReposo[0]);
        const ni = escala.indexOf(grado);
        if (ni >= 0) { penultimoIndice = indiceActual; indiceActual = ni; }
      } else if (!esFinalCompas && esTiempoFuerte && azarDelCompas() < 0.2) {
        // Ancla ocasional en tiempo fuerte (NO en la última nota: ahí la línea sigue).
        grado = pickRandom(perfil.gradosReposo.concat([perfil.gradoColor]));
        const ni = escala.indexOf(grado);
        if (ni >= 0) { penultimoIndice = indiceActual; indiceActual = ni; }
      } else {
        // Paso del MOTIVO caminando por TODA la escala (octava completa) — también
        // en la última nota de compases intermedios, para que la línea SIGA al
        // compás siguiente en vez de cerrarse. Rebote en los bordes de la octava.
        // ARCO DE FRASE: en la 1ª mitad de la frase la línea tiende a SUBIR, en la
        // 2ª a BAJAR → subidas y bajadas melódicas "como una canción", no plano.
        const arcoFase = ms.barInPhrase <= (ms.phraseLength / 2) ? 1 : -1;
        // Paso melódico VARIADO (no un contorno cíclico corto que se repite y suena
        // "atascado"): mayormente conjunto en la dirección del arco, con floreo y
        // saltos de 3ª/4ª ocasionales → la línea recorre la escala con subidas y
        // bajadas reales en vez de oscilar entre dos notas.
        // PASO DEL MOTIVO (auditoría 07-17: el contorno se calculaba y SE TIRABA — la
        // línea era una caminata aleatoria sin tema). La célula del motivo dicta tamaño
        // y signo del paso; el arco de frase lo ORIENTA (2ª mitad → espejo) y queda un
        // 18% de floreo aleatorio como sal. Así enunciado/secuencia/inversión SE OYEN:
        // un tema reconocible que evoluciona, como en un taqsim real.
        // (A/B a oído: el contorno da TEMA pero también más saltos; el sayr clásico es
        // más conjunto).
        let paso;
        if (!Array.isArray(contorno) || !contorno.length) {
          const rArc = azarDelCompas();
          if (rArc < 0.5) paso = arcoFase;
          else if (rArc < 0.68) paso = -arcoFase;
          else if (rArc < 0.86) paso = arcoFase * 2;
          else paso = arcoFase * 3;
        } else if (azarDelCompas() < 0.18) {
          paso = (azarDelCompas() < 0.5 ? 1 : -1) * (azarDelCompas() < 0.7 ? 1 : 2); // floreo
        } else {
          const celdaMotivo = contorno[(ms.pasoDelMotivo || 0) % contorno.length] || 1;
          ms.pasoDelMotivo = (ms.pasoDelMotivo || 0) + 1;
          paso = arcoFase >= 0 ? celdaMotivo : -celdaMotivo;
        }
        // El techo efectivo de la caminata es el del SAYR (sube con el desarrollo), no la
        // octava entera: en la exposición la línea se queda en el jins grave y va abriendo.
        let siguiente = indiceActual + paso;
        if (siguiente > techoSayr) siguiente = techoSayr - (1 + Math.floor(azarDelCompas() * 2));
        if (siguiente < 0) siguiente = 1 + Math.floor(azarDelCompas() * 2);
        siguiente = Math.max(0, Math.min(techoSayr, siguiente));
        if (siguiente === indiceActual) {
          siguiente = indiceActual < techoSayr ? indiceActual + 1 : Math.max(0, indiceActual - 1);
        }
        // ANTI-OSCILACIÓN: no volver a la nota de hace DOS pasos (rompe el bucle
        // A-B-A-B que sonaba "cuatro notas que se repiten"). Empuja en la dirección
        // del arco para seguir recorriendo la escala.
        if (siguiente === penultimoIndice && penultimoIndice !== indiceActual) {
          siguiente = Math.max(0, Math.min(techoSayr, indiceActual + arcoFase * (1 + Math.floor(azarDelCompas() * 2))));
          if (siguiente === indiceActual) siguiente = indiceActual < techoSayr ? indiceActual + 1 : Math.max(0, indiceActual - 1);
        }
        penultimoIndice = indiceActual;
        indiceActual = siguiente;
        grado = escala[indiceActual];
      }
      degrees.push(grado);
      accumulated += durations[index];
    }
    // Guardar dónde acabó para CONTINUAR la línea — SIEMPRE, también entre frases,
    // para que el registro no salte de golpe entre compases ("a veces cambia
    // demasiado y se rompe"). La forma (arco, cadencia) ya da variedad sin saltos.
    ms.lastIndex = indiceActual;

    // ORNAMENTACIÓN (floreo/"tiroris" del taqsim, el sabor de encantador de
    // serpientes / danza del ombligo): un trino AISLADO de vecina sobre una nota
    // rápida suelta → adorno característico del oud/ney. OJO: antes se aplicaba en
    // cadena al 50% de cada racha rápida, lo que CONVERTÍA toda la racha en una
    // oscilación A-B-A-B ("cuatro notas que se repiten"). Ahora: probabilidad baja,
    // NUNCA en notas consecutivas (no se encadena), y respeta la línea melódica.
    for (let i = 1; i < degrees.length - 1; i += 1) {
      if (durations[i] === 1 && durations[i - 1] === 1 && durations[i + 1] === 1
          && azarDelCompas() < 0.18) {
        const idxActual = escala.indexOf(degrees[i]);
        if (idxActual >= 0) {
          const vecino = idxActual < ultimoIndice ? idxActual + 1 : Math.max(0, idxActual - 1);
          degrees[i] = escala[vecino];
          i += 1;  // saltar la siguiente para no encadenar trinos (evita oscilación)
        }
      }
    }

    const tokens = degrees.map((degree, index) => `${degree}:${durations[index]}`);
    return { tokens, degrees, durations, totalDuration: accumulated };
  }

  function generatePhrase(genreKey, chordSymbol, options) {
    const config = options || {};
    const length = Math.max(1, Math.min(64, Number(config.length) || 4));
    const rhythmic = generateRhythmicPhrase(genreKey, chordSymbol, { barDuration: length * 2 });
    return rhythmic.degrees.slice(0, length);
  }

  // Conversión a MIDI relativa a la tónica (modal): el grado se coloca sobre la
  // tónica del tema, sin transponer por acordes (la música árabe es monofónica).
  // La cuantización a escala y el registro los aplica symbolic-composer después.
  function toMidi(degree, chordSymbol, keyRootMidi) {
    const root = Number.isFinite(keyRootMidi) ? keyRootMidi : 60;
    const semis = DEGREE_SEMITONES[degree];
    return root + (semis != null ? semis : 0);
  }

  window.MaqamMelodyGenerator = {
    isReady: () => window.MAQAM_MELODY_ENABLED !== false,
    generatePhrase,
    generateRhythmicPhrase,
    toMidi,
    MAQAM_PROFILES,
    DEGREE_SEMITONES,
    // CANCIÓN NUEVA = MOTIVO NUEVO (oído 07-19 "los subgéneros se arrastran"): era el
    // ÚNICO generador melódico sin resetSongTheme — el contorno/transpose de la canción
    // anterior sobrevivía en el maqam nuevo hasta que vidaMotivo expiraba. Lo llama el
    // reroll junto a los resets de Pentatonic/Pop/Electronic/Orchestral.
    resetSongTheme: () => { Object.keys(motifStates).forEach((k) => { delete motifStates[k]; }); },
  };

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) {
    console.log('[MaqamMelodyGenerator] cargado — melodía modal de maqam');
  }
})();
