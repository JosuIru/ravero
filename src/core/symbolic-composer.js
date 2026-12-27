/**
 * SymbolicComposer — orquestador único del subsistema simbólico.
 *
 * Encapsula la generación de melodía y drums aprendidos + enriquecimiento del
 * pool de progresiones armónicas. Punto central de llamada para los tres
 * wire-ins en el código existente:
 *
 *   refresh-managed-clip-midi.js → SymbolicComposer.generateMelodyForClip(clip, ctx)
 *   run-bar.js             → SymbolicComposer.generateDrumsForGenre(genre, canonical)
 *   (boot)                 → SymbolicComposer.enrichChordPool()
 *
 * Estado encapsulado dentro del módulo (no globals sueltos en window.state):
 *   - _melodyMemory         memoria por track para cross-bar continuity
 *   - _syncLeadsSeen        set por ciclo de sync: evita duplicación de melody
 *   - _currentSyncTag       marca el ciclo actual para resetear _syncLeadsSeen
 *   - _chordPoolEnriched    guard contra double-injection
 *   - _stats                contadores para observabilidad
 *
 * Flags externos respetados (todos opt-out salvo MELODY_CHANCE que es tuning):
 *   window.SYMBOLIC_SAMPLERS_ENABLED = false  → desactiva todo
 *   window.LEARNED_MELODY_CHANCE = 0.3        → probabilidad por bar en lead
 *   window.LEARNED_DRUMS_CHANCE = 0.2         → probabilidad por bar en drums
 *   window.LEARNED_MELODY_CROSS_BAR = false   → desactiva continuity
 *   window.LEARNED_MELODY_SECTION_AWARE = false → desactiva section profiles
 *   window.LEARNED_MELODY_LOG / _DRUMS_LOG = false → silencia logs
 */
(function() {
  'use strict';

  // CANTABILE DE ARCO — helper puro (exportado para el arnés headless): pliega la
  // octava de `pitch` hacia `prevPitch` cuando el salto supera una 6ª (>9 st) y la
  // octava vecina cae dentro de [floor, ceil] REDUCIENDO el salto. La cuerda frotada
  // canta por grados conjuntos; los saltos grandes del n-gram suenan a azar, no a arco.
  function foldBowedConjunct(pitch, prevPitch, floor, ceil) {
    let best = pitch;
    if (!Number.isFinite(prevPitch) || Math.abs(pitch - prevPitch) <= 9) return best;
    for (const candidate of [pitch - 12, pitch + 12]) {
      if (candidate >= floor && candidate <= ceil
          && Math.abs(candidate - prevPitch) < Math.abs(best - prevPitch)) {
        best = candidate;
      }
    }
    return best;
  }
  window.foldBowedConjunct = foldBowedConjunct;

  // Convenciones roman numeral ↔ semitonos (espejadas del melody sampler).
  const CHORD_SYMBOL_MAJOR_MODE = { 0:'I',1:'bII',2:'ii',3:'bIII',4:'iii',5:'IV',6:'#IV',7:'V',8:'bVI',9:'vi',10:'bVII',11:'vii' };
  const CHORD_SYMBOL_MINOR_MODE = { 0:'i',1:'bII',2:'ii',3:'III',4:'iii',5:'iv',6:'bV',7:'V',8:'VI',9:'vi',10:'VII',11:'vii' };

  const SCALE_MAP_FALLBACK = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    minorPentatonic: [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10]
  };

  const GENRE_SIGNATURE_SCALE = {
    rock: 'minor', hardrock: 'mixolydian', pop: 'major', punk: 'minor',
    metal: 'phrygian', reggae: 'major', ska: 'major', blues: 'blues',
    funk: 'dorian', funkrock: 'dorian', grunge: 'minor',
    // goa/psy/acid: 'phrygian' para que la cuantización PRESERVE el b2 (2ª bemol) que
    // es el color oscuro de la 303; sin esto caían a 'minor' (2ª natural) y se perdía.
    goa: 'phrygian', psytrance: 'phrygian', psy: 'phrygian',
    acid: 'phrygian',   // (darkpsy retirado 2026-09-02: no es un género del catálogo, el guardián lo cazó)
    // Sin entrada aquí se cae al fallback 'minor' de abajo — menor natural, sin 2ª aumentada
    // ni 7ª mayor: justo lo que le quita el carácter a estas músicas. balkan/gypsyswing lo
    // sufrían (07-26). La escala de la RECETA manda sobre esto; esto es la red por debajo.
    // BALKAN → 'hungarian', NO 'phrygian' (07-30, oído: "balcánica siempre suena
    // desafinada"). El comentario de arriba pedía "2ª aumentada y 7ª mayor, justo lo que le
    // da carácter a estas músicas"… y asignaba FRIGIO, que no tiene ninguna de las dos
    // (2ª menor y 7ª menor). Quien lo escribió sabía qué quería y eligió la escala que no
    // era. Frente a la escala real balcánica [0,2,3,6,7,8,11], el frigio [0,1,3,5,7,8,10]
    // difiere en TRES de los siete grados, y en todos por un SEMITONO: 2ª, 4ª y 7ª. Con la
    // armonía en una y la melodía en otra, el choque es constante — eso no se percibe como
    // "otro modo", se percibe como desafinado.
    // Se usa 'hungarian' porque es la clave que EXISTE en AUTO_COMPOSER_SCALE_MAP y
    // contiene exactamente esos intervalos; 'balkan' está definida en HarmonyEngine pero
    // NO en el scaleMap, así que pedirla ahí caía al fallback (el otro lado del mismo bug).
    gypsyswing: 'harmonicMinor', balkan: 'hungarian', balkanbeats: 'hungarian',
    celtic: 'mixolydian', arabic: 'arabic', indian: 'arabic', flamenco: 'phrygian',
    // RED POR DEBAJO COMPLETA (2026-09-02, dictamen: "escala 40" en todo el groove, el jazz
    // y la mitad de la electrónica): sin fila, el fallback era 'minor' para TODOS —soul,
    // salsa, bossa, house y edm en menor natural mientras su armonía (macro-harmony-plan)
    // iba en mayor o dórico: el mismo semitono de desajuste que ya mordió en balkan y funk.
    // Cada fila copia la PRIMERA escala de genreScales del plan armónico, que es la
    // autoridad; la receta sigue mandando por encima de esto.
    soul: 'dorian', salsa: 'major', latin: 'major', bossanova: 'major', jazz: 'dorian', disco: 'major',
    synthwave: 'minor', techno: 'minor', hardtechno: 'phrygian', house: 'major', trance: 'minor',
    drumandbass: 'minor', lofi: 'minor', ambient: 'dorian', afrobeats: 'major', reggaeton: 'minor',
    hiphop: 'minor', drill: 'phrygian', trap: 'minor', chillout: 'dorian', deephouse: 'major',
    techhouse: 'dorian', edm: 'major', hardcore: 'minor', minimal: 'dorian', jungle: 'minor',
    breakbeat: 'dorian', dubstep: 'minor', gabber: 'phrygian', industrial: 'phrygian', dark: 'phrygian',
    classical: 'major', orchestral: 'major', cinematic: 'minor', newage: 'major', world: 'dorian',
    nativeamerican: 'minorPentatonic', medieval: 'dorian', asiandub: 'dorian', fusion: 'dorian',
    acustico: 'major', palimpsesto: 'dorian',
  };

  // Estado privado del orquestador.
  const state = {
    enabled: true,
    melodyMemory: Object.create(null),
    syncLeadsSeen: new Set(),
    syncLeadsDueno: new Map(),   // ventana → pista que la reclamó (ver LEAD_REESCRITO_NO_ES_DUPLICADO)
    currentSyncTag: null,
    chordPoolEnriched: false,
    motifs: Object.create(null),
    stats: { melodiesGenerated: 0, drumsGenerated: 0, melodiesSkippedDuplicate: 0 }
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function isEnabled() {
    if (state.enabled === false) return false;
    if (window.SYMBOLIC_SAMPLERS_ENABLED === false) return false;
    return true;
  }

  function logMelody(message) {
    // OFF por defecto (opt-in con window.LEARNED_MELODY_LOG = true): este log dispara
    // CIENTOS de líneas/minuto con arrays grandes; con DevTools abierto, el coste de
    // serializar+pintar cada console.log atascaba el hilo principal → el scheduler de
    // transporte se retrasaba (Resync: lag 600ms+) → PARONES de audio y xruns.
    if (window.LEARNED_MELODY_LOG !== true) return;
    console.log(message);
  }

  // Infer roman numeral del símbolo publicado por band-composer o via offset.
  function resolveChordSymbol(ctx) {
    if (typeof ctx?.chordSymbol === 'string' && ctx.chordSymbol) return ctx.chordSymbol;
    const chordRootMidi = Number.isFinite(ctx.chordRootMidi) ? ctx.chordRootMidi : ctx.keyRootMidi;
    // Si el caller ya resolvio una raiz por posicion de clip, esa posicion manda.
    // Antes se priorizaba autoComposerBandChordSymbol global: podiamos pasar
    // chordRootMidi=IV/V/vi por startBar, pero el sampler seguia generando como si
    // todos los clips estuvieran en el acorde actual del playhead. Resultado: la
    // armonia de fondo avanzaba, pero la melodia se comportaba como un loop global.
    if (!Number.isFinite(ctx.chordRootMidi)) {
      const bandSymbol = window.state?.autoComposerBandChordSymbol;
      if (typeof bandSymbol === 'string' && bandSymbol) return bandSymbol;
    }
    const scaleName = String(ctx.scaleName || window.state?.autoComposerScale || 'minor');
    const modeIsMinor = /minor|phrygian|dorian/i.test(scaleName);
    const semitonesFromKey = ((chordRootMidi - ctx.keyRootMidi) % 12 + 12) % 12;
    const map = modeIsMinor ? CHORD_SYMBOL_MINOR_MODE : CHORD_SYMBOL_MAJOR_MODE;
    return map[semitonesFromKey] || 'I';
  }

  // Cache de escala por (género, escala preferida). resolveGenreScale es función de CONFIG
  // estática (AUTO_COMPOSER_SCALE_MAP / GENRE_SIGNATURE_SCALE, inmutables tras init): el mismo
  // input devuelve el MISMO array compás a compás. Cachear evita el Object.keys().find() que se
  // recorría por cada clip melódico (5-8 por compás) sin tocar la variación — la escala no es lo
  // que varía, lo hace el generador. LRU simple (cota 120). Devuelve la misma referencia que la
  // versión sin cache, así que el comportamiento es idéntico.
  const _genreScaleCache = new Map();
  function resolveGenreScale(genre, preferredScaleName) {
    const scaleCacheKey = `${genre}\u0000${preferredScaleName || ''}`;
    const cachedScale = _genreScaleCache.get(scaleCacheKey);
    if (cachedScale) return cachedScale;
    const resolvedScale = resolveGenreScaleUncached(genre, preferredScaleName);
    _genreScaleCache.set(scaleCacheKey, resolvedScale);
    if (_genreScaleCache.size > 120) _genreScaleCache.delete(_genreScaleCache.keys().next().value);
    return resolvedScale;
  }
  function resolveGenreScaleUncached(genre, preferredScaleName) {
    const scaleMap = window.AUTO_COMPOSER_SCALE_MAP || SCALE_MAP_FALLBACK;
    // Prioridad a la ESCALA REAL activa (ctx.scaleName = state.autoComposerScale):
    // p.ej. arabic → 'arabic' [0,1,4,5,7,8,11] con su 2ª bemol/2ª aumentada. Antes
    // se ignoraba y se usaba GENRE_SIGNATURE_SCALE, que no tiene 'arabic' → caía a
    // 'minor' (2ª natural) y aplanaba el maqam a una escala occidental ("suena house,
    // no árabe"). El generador maqam ya produce los grados correctos; cuantizar a la
    // escala real los preserva en vez de pisarlos.
    // Resolver la escala viva respetando camelCase: las claves del mapa son camelCase
    // (harmonicMinor, melodicMinor, minorPentatonic), así que un toLowerCase ciego no
    // las encontraba → caía a GENRE_SIGNATURE_SCALE/minor y se perdía el modo.
    const preferredRaw = String(preferredScaleName || '');
    if (preferredRaw) {
      let preferredKey = preferredRaw;
      if (!Array.isArray(scaleMap[preferredKey])) {
        const preferredLower = preferredRaw.toLowerCase();
        preferredKey = Object.keys(scaleMap).find((k) => k.toLowerCase() === preferredLower) || preferredKey;
      }
      if (Array.isArray(scaleMap[preferredKey]) && scaleMap[preferredKey].length) {
        return scaleMap[preferredKey];
      }
    }
    const scaleName = GENRE_SIGNATURE_SCALE[String(genre).toLowerCase()] || 'minor';
    return scaleMap[scaleName] || scaleMap.minor || SCALE_MAP_FALLBACK.minor;
  }

  function quantizeToScale(pitch, tonic, scaleIntervals) {
    if (!Array.isArray(scaleIntervals) || scaleIntervals.length === 0) return pitch;
    const pc = ((pitch - tonic) % 12 + 12) % 12;
    if (scaleIntervals.includes(pc)) return pitch;
    let bestPc = scaleIntervals[0];
    let bestDistance = 12;
    for (const degreePc of scaleIntervals) {
      const distUp = (degreePc - pc + 12) % 12;
      const distDown = (pc - degreePc + 12) % 12;
      const minDist = Math.min(distUp, distDown);
      if (minDist < bestDistance) { bestDistance = minDist; bestPc = degreePc; }
    }
    const diffUp = (bestPc - pc + 12) % 12;
    const diffDown = (pc - bestPc + 12) % 12;
    return diffUp <= diffDown ? pitch + diffUp : pitch - diffDown;
  }

  // EL AZAR DEL SOLISTA ES SUYO (2026-11-18). Siete tiradas de este archivo y de melody-fitness salían del Math.random
  // compartido: la humanización de la fuerza (±8), si el clip usa la frase aprendida, el desarrollo del motivo y qué nota
  // se vuelve silencio. Con el azar sembrado (el enlace ?n=, el arnés, el golden) eso ataba al solista al ORDEN de las
  // llamadas de todo el motor: medido en blues, callar el acompañamiento en una vuelta hacía que otra parte tirase 127
  // veces más en seis compases y el solista cambiaba de fuerza —y alguna nota— en 34 compases de otra parte de la canción;
  // en el juez, avisos que aparecían y desaparecían en pistas que nadie había tocado. Ahora cada tirada sale de su clave
  // (pista, compás, paso): la misma nota tiene la misma vida aunque cambie lo que suena alrededor.
  // Knob: AZAR_SEMBRADO = false → Math.random, como antes.
  function tiradaDelSolista(...partes) {
    return (window.AZAR_SEMBRADO !== false && window.Semillas && typeof window.Semillas.tiradaPorClave === 'function')
      ? window.Semillas.tiradaPorClave('solista', ...partes) : Math.random();
  }

  // Desarrollo motívico para la ruta n-gram: captura el contorno (deltas de altura)
  // como MOTIVO y, cada pocas frases, devuelve una transformación desarrollada
  // (secuencia/inversión/retrógrado/retrógrado-inverso) en vez de la frase del
  // modelo → recurrencia temática que EVOLUCIONA, no repetición. Mantiene
  // duraciones/tiempos, cuantiza a la escala y respeta el registro.
  function applyMotifDevelopment(trackId, notes, scaleTonic, scaleIntervals, sectionMaxPitch, contextKey = '', sectionMinPitch = 36, claveDeAzar = '') {
    if (!Array.isArray(notes) || notes.length < 3) return notes;
    // Las tiradas del motivo, por la clave del clip (pista y compás); sin clave, el azar de siempre.
    const tiradaDelMotivo = (cual) => (claveDeAzar ? tiradaDelSolista('motivo', claveDeAzar, cual) : Math.random());
    const mk = typeof createMidiNote === 'function' ? createMidiNote : null;
    const key = `${String(contextKey || 'global')}:${String(trackId || 'lead')}`;
    const pitches = notes.map((n) => n.pitch);
    const deltas = [];
    for (let i = 1; i < pitches.length; i++) deltas.push(pitches[i] - pitches[i - 1]);
    const maxP = Math.min(84, Number.isFinite(sectionMaxPitch) ? sectionMaxPitch : 84);
    const motif = state.motifs[key];
    // Sin motivo o agotado: ENUNCIAR (capturar este contorno como motivo nuevo).
    if (!motif || motif.age >= motif.life) {
      state.motifs[key] = { deltas: deltas.slice(), life: 2 + Math.floor(tiradaDelMotivo('vida') * 3), age: 0 };
      return notes;
    }
    motif.age += 1;
    // Mitad de frases elegibles: variación libre (se respeta la salida del generador).
    if (!motif.deltas.length || tiradaDelMotivo('se-desarrolla') >= 0.5) return notes;
    // GUARD DE CLIP LARGO — CAUSA RAÍZ de "siempre la misma melodía / un bloque que se
    // repite N veces, en cualquier género": abajo el motivo se aplica CÍCLICAMENTE
    // (dev[i % dev.length]) a TODA la frase. Si la frase es mucho más larga que el motivo
    // (clip largo de 100+ notas con un motivo corto de ~13-42 capturado de una frase de 1
    // compás), eso TILEA el motivo en bloque idéntico → el lead toca el mismo trozo una y
    // otra vez (verificado en logs: bloque de 42 ×3 = 126 notas; de 13 ×7 = 101). El
    // desarrollo motívico solo tiene sentido cuando la frase es de tamaño comparable al
    // motivo (1-2 compases). Para clips largos, respetar la salida (ya variada) del generador.
    if (notes.length > motif.deltas.length + 4) return notes;
    // Desarrollar el motivo.
    let dev = motif.deltas.slice();
    const t = tiradaDelMotivo('transformacion');
    let seqShift = 0;
    if (t < 0.35) seqShift = (tiradaDelMotivo('sentido') < 0.5 ? 2 : -2);   // secuencia (transpone el arranque)
    else if (t < 0.52) dev = dev.map((d) => -d);               // inversión
    else if (t < 0.64) dev = dev.slice().reverse();            // retrógrado
    else if (t < 0.76) dev = dev.map((d) => -d).reverse();     // retrógrado-inverso
    // DISMINUCIÓN intervalica: los saltos se encogen a pasos (línea más conjunta/cantábile).
    // Preserva el signo y un mínimo de ±1 para NO estancar la melodía (un salto nunca se
    // vuelve 0). Las transformaciones de motivo de band-composer (augmentMotif/diminishMotif)
    // estaban muertas — su salida se descartaba; esta es la ruta VIVA del lead.
    else if (t < 0.88) dev = dev.map((d) => (d === 0 ? 0 : Math.sign(d) * Math.max(1, Math.round(Math.abs(d) * 0.5))));
    // AUMENTACIÓN intervalica: los saltos se amplían (línea más angular/dramática). El
    // plegado por octava de abajo evita que se dispare fuera de rango.
    else dev = dev.map((d) => d * 2);
    // PLEGADO POR OCTAVA en vez de clamp (mismo fix que la generación principal y el
    // maqam): si el motivo desarrollado se sale del rango, se pliega una octava en vez
    // de APLASTARSE contra el techo (que creaba "nota atascada" 72,72,72). Clamp solo
    // de último recurso si el rango es <1 octava.
    // EL SUELO ESTABA CABLEADO A 36 (2026-08-18). El techo sí llega del llamador
    // (Math.min(sectionMaxPitch, pitchCeil), o sea el registro del género), pero el suelo
    // no: este pase de desarrollo motívico volvía a plegar hasta el Do2 y deshacía el
    // registro que la generación principal acababa de imponer. Medido en flamenco: la
    // falseta salía a MIDI 36 cuando la guitarra no baja del 40 — el toque sonaba grave y
    // turbio, doblando al bajo en vez de cantar.
    const pitchFloor = Number.isFinite(Number(sectionMinPitch)) ? Number(sectionMinPitch) : 36;
    const pitchCeil = maxP;
    const plegarEnRango = (p) => {
      if (pitchCeil - pitchFloor >= 12) {
        while (p > pitchCeil) p -= 12;
        while (p < pitchFloor) p += 12;
      }
      return clamp(p, pitchFloor, pitchCeil);
    };
    let cur = quantizeToScale(plegarEnRango(pitches[0] + seqShift), scaleTonic, scaleIntervals);
    const out = [cur];
    for (let i = 0; i < notes.length - 1; i++) {
      const d = dev[i % dev.length];
      let next = quantizeToScale(plegarEnRango(cur + d), scaleTonic, scaleIntervals);
      // ANTI-OSCILACIÓN A-B-A (mismo fix que el maqam): no volver a la nota de hace
      // dos pasos → rompe el bucle de dos notas que el desarrollo del motivo podía
      // generar en frases libres ("se queda pegado entre dos notas").
      if (out.length >= 2 && next === out[out.length - 2] && next !== cur) {
        const dir = d >= 0 ? 1 : -1;
        next = quantizeToScale(plegarEnRango(cur + dir * 2), scaleTonic, scaleIntervals);
      }
      cur = next;
      out.push(cur);
    }
    return notes.map((n, i) => (mk
      ? mk(out[i], n.startStep, n.durationSteps, n.velocity)
      : Object.assign({}, n, { pitch: out[i] })));
  }

  // ─────────────────────────────────────────────────────────────
  // API pública
  // ─────────────────────────────────────────────────────────────

  // Marca el inicio de un ciclo de sincronización de clips. Resetea el set
  // de leads ya procesados para que el PRIMER lead track del ciclo reciba
  // melodía y el resto caiga al canonical. Sin esto, múltiples lead tracks
  // generan melodías independientes = "dos compositores a la vez".
  function beginSyncCycle(tag) {
    if (state.currentSyncTag !== tag) {
      state.currentSyncTag = tag;
      state.syncLeadsSeen.clear();
      state.syncLeadsDueno.clear();
    }
  }

  // Selecciona el sampler melódico según el género: generador jazz teórico para
  // géneros jazzy (lofi/jazz), coherente con sus acordes jazz aprendidos; n-gram
  // para el resto. Opt-out: window.JAZZ_MELODY_ENABLED = false.
  function pickMelodySampler(genre) {
    // Maqam: melodía modal idiomática para géneros con maqam declarado (arabic).
    // Tiene prioridad porque su recorrido (sayr) define el estilo árabe.
    if (window.MAQAM_MELODY_ENABLED !== false
        && window.MaqamMelodyGenerator
        && typeof window.MaqamMelodyGenerator.isReady === 'function'
        && window.MaqamMelodyGenerator.isReady()
        && window.MaqamTuning
        && typeof window.MaqamTuning.getGenreMaqamName === 'function'
        && window.MaqamTuning.getGenreMaqamName(genre)) {
      return window.MaqamMelodyGenerator;
    }
    // RECETA CON ESCALA ÁRABE FIJADA (2026-08-07, cazado en world/saz-semai): la receta
    // pin-ea scale:'arabic' (forma culta otomana, lead saz) pero el género enruta al
    // PENTATÓNICO (kalimba) → la voz componía pentatónica contra hijaz = 64 roces de 2ª
    // menor en 24 pasos con el acompañamiento. Si la receta fija escala árabe, la voz es
    // un TAQSIM aunque el género no sea maqam (el generador cae a bayati sin maqam de
    // género — verificado). Mismo patrón que psyConLeadMelodico: la receta matiza la ruta.
    const recetaEscalaArabe = (typeof window.getActiveSongRecipe === 'function')
      && String(window.getActiveSongRecipe()?.scale || '').toLowerCase() === 'arabic';
    if (recetaEscalaArabe
        && window.MAQAM_MELODY_ENABLED !== false
        && window.MaqamMelodyGenerator
        && typeof window.MaqamMelodyGenerator.isReady === 'function'
        && window.MaqamMelodyGenerator.isReady()) {
      return window.MaqamMelodyGenerator;
    }
    // bossanova = jazz brasileño suave → el JazzMelodyGenerator (maj7/9, fraseo) es su
    // voz natural (antes caía al n-gram de pop).
    // salsa/latin: la trompeta solista necesita FRASES de metal con hilo (montuno/mambo),
    // no el motor de motivos ELECTRÓNICO al que caían antes ("poca melodía, pierde el hilo,
    // desafina"). El JazzMelodyGenerator (frases con dirección, tensiones, tesitura de metal)
    // es lo más idiomático disponible para el viento de salsa.
    // ska añadido: los horns del ska (skatalites) eran músicos de JAZZ → frases jazzy con dirección/
    // tensiones (tesitura de metal), no blues-pentatónico. Reggae SÍ se queda pentatónico (bluesy,
    // espacioso, call-response = su carácter laid-back). Se comprueba ANTES que la lista pentatónica.
    // FLAMENCO: FALSETA compuesta (frigio andaluz + picado descendente + cadencia b2→1 + arco de
    // frase) en vez del n-gram genérico que sonaba a "melodía en modo flamenco" pero no a falseta.
    // Es su MaqamMelodyGenerator. Va ANTES del jazz. Opt-out: window.FLAMENCO_MELODY_ENABLED = false.
    const flamencoGenres = window.FLAMENCO_MELODY_GENRES || ['flamenco'];
    if (window.FLAMENCO_MELODY_ENABLED !== false
        && window.FlamencoFalsetaGenerator
        && typeof window.FlamencoFalsetaGenerator.isReady === 'function'
        && window.FlamencoFalsetaGenerator.isReady()
        && flamencoGenres.includes(genre)) {
      return window.FlamencoFalsetaGenerator;
    }
    // hiphop añadido: boom-bap = loop jazzy/soul de muestreo (rhodes/bell), NO el motivo electrónico
    // que desarrolla hacia un drop (al que caía antes). Fraseo corto jazzy sobre menor/dórico.
    // ska QUITADO de jazz (07-24, eval:bandmelody stacc=7%): el JazzMelodyGenerator daba frases LEGATO
    // (dur=3.4, casi sin staccato) = lírico y lento, lo contrario del ska. El ska es offbeat PICADO y
    // saltarín (stabs de metal two-tone) → va al pentatónico SINCOPADO (abajo, con reggae, su primo).
    // acustico añadido (2026-08-06, "melodías bonitas, fraseos con emoción"): caía al n-gram
    // genérico que VAGA. La "guitarra que canta" del cantautor pide frases LÍRICAS con
    // dirección y respiración — lo mismo que hace cantar a bossanova, su pariente de nylon.
    // acustico QUITADO de jazz (2026-09-03, "rock con la guitarra apagada"): las tensiones
    // 9/11/13 y el fraseo bebop vagaban sobre un cantautor. Va al generador orquestal
    // (familia 'cancion': motivo que vuelve, diatónico, por grados conjuntos).
    const jazzGenres = window.JAZZ_MELODY_GENRES || ['lofi', 'jazz', 'bossanova', 'salsa', 'latin', 'chillout', 'hiphop'];
    if (window.JAZZ_MELODY_ENABLED !== false
        && window.JazzMelodyGenerator
        && typeof window.JazzMelodyGenerator.isReady === 'function'
        && window.JazzMelodyGenerator.isReady()
        && jazzGenres.includes(genre)) {
      return window.JazzMelodyGenerator;
    }
    // Pentatónico idiomático para blues/funk/reggae (pentatónica + blue notes +
    // fraseo call-response), en vez del n-gram genérico — igual idea que el maqam.
    // world añadido: su lead es la KALIMBA (lamelófono africano) — su idioma son
    // ostinatos pentatónicos cíclicos con call-response, no el motivo electrónico
    // que desarrolla hacia un drop (al que caía antes: "kalimba tocando frases de synth").
    // afrobeats añadido: highlife/afropop = ostinato pentatónico MAYOR con call-response (guitarra/
    // marimba), no el motivo electrónico que construye tensión hacia un drop (al que caía antes).
    // + fusion (2026-08-30): es una banda ELECTRO-FUNK y no tenía generador ninguno, así
    // que su melodía salía del n-gram genérico cayendo a pop. Lo que define a este género
    // es la mano derecha del funk —dórico, síncopa, reposo en la b7—, y eso lo escribe el
    // pentatónico con perfil propio (ver PENTATONIC_PROFILES.fusion). El timbre sintético
    // lo sigue poniendo su mapa de instrumentos: aquí se decide QUÉ toca, no con qué suena.
    const pentatonicGenres = window.PENTATONIC_MELODY_GENRES
      || ['blues', 'funk', 'funkrock', 'reggae', 'ska', 'rock', 'hardrock', 'punk', 'grunge', 'metal', 'soul', 'world', 'afrobeats', 'fusion',
        // SIN MOTOR Y SIN CORPUS (2026-08-31): raggamuffin no estaba en ninguna lista del
        // despachador y tampoco tiene datos n-gram propios, así que su melodía salía de
        // `byGenre.pop` — un corpus de FOLK INGLÉS. Ahora va al pentatónico con perfil propio
        // (menor a contratiempo: más oscuro y duro que su primo reggae, que ya estaba aquí).
        'raggamuffin',
        // country (2026-09-07): sin corpus propio caía al n-gram genérico; el lick de Telecaster es
        // pentatónica MAYOR con la b3 de paso (perfil `country` en pentatonic-melody.js).
        'country'];
    // FUSIÓN NO ES ELECTRO-FUNK EN SUS CARAS MÁQUINA (2026-09-22, oído: "las composiciones de fusión
    // suenan anárquicas"). El perfil pentatónico de fusión está escrito como funk dórico —el fósil
    // que el usuario ya desmintió— y se aplicaba a TODAS sus caras: medido en la cara `hard-techno`,
    // el solista cantaba en pentatónica de funk mientras sonaban arp de trance, pad de trance,
    // sección de metales y cola de acordes de techno. Ocho idiomas a la vez es justo lo anárquico.
    // En las caras de máquina manda el idioma de club: motivo que evoluciona hacia el drop.
    if ((genre === 'fusion')
        && typeof window.esCaraMaquinaDeFusion === 'function' && window.esCaraMaquinaDeFusion()
        && window.ElectronicMelodyGenerator
        && (typeof window.ElectronicMelodyGenerator.isReady !== 'function' || window.ElectronicMelodyGenerator.isReady())) {
      return window.ElectronicMelodyGenerator;
    }
    if (window.PENTATONIC_MELODY_ENABLED !== false
        && window.PentatonicMelodyGenerator
        && typeof window.PentatonicMelodyGenerator.isReady === 'function'
        && window.PentatonicMelodyGenerator.isReady()
        && pentatonicGenres.includes(genre)) {
      return window.PentatonicMelodyGenerator;
    }
    // POP: HOOK pegadizo (pentatónica mayor + gancho que se repite) en vez del n-gram que
    // vaga sin engancharse. El pop se define por el gancho que se queda, no por desarrollar.
    // reggaeton añadido: su melodía es un HOOK vocal corto y repetitivo sobre el dembow (riff
    // machacón), no un motivo electrónico que se desarrolla. El generador de hook pop encaja
    // (repite el gancho con variación); usa la pentatónica del modo vivo (menor reggaetonero).
    const popGenres = window.POP_MELODY_GENRES || ['pop', 'reggaeton'];
    if (window.POP_MELODY_ENABLED !== false
        && window.PopMelodyGenerator
        && typeof window.PopMelodyGenerator.isReady === 'function'
        && window.PopMelodyGenerator.isReady()
        && popGenres.includes(genre)) {
      return window.PopMelodyGenerator;
    }
    // ACID/303: goa/psytrance/acid NO son melódicos — su firma es una SECUENCIA acid
    // hipnótica (root+octavas+slides+cromatismos que muta despacio). Va ANTES del
    // generador electrónico genérico. Es su MaqamMelodyGenerator. Opt-out ACID_SEQUENCE_ENABLED.
    // hardtechno añadido: su firma también es ostinato/secuencia hipnótica corta (no
    // melodía desarrollada) → reusa el 303 hipnótico en vez del electrónico melódico.
    const acidGenres = window.ACID_SEQUENCE_GENRES || ['goa', 'psytrance', 'acid', 'psy', 'darkpsy', 'hardtechno'];
    // goa/psytrance tienen CARAS MELÓDICAS (recetas goa-melodic/psy-progressive con lead supersaw/pad):
    // solo van a la secuencia 303 root-heavy si su lead ES 'acid'; con lead melódico caen al generador
    // electrónico (supersaw soaring). Antes iban SIEMPRE a la 303 → sus caras melódicas sonaban idénticas
    // a 'acid'. acid/hardtechno/darkpsy siguen siempre en 303 (su firma ES la secuencia).
    const activeRecipeLead = (typeof window.getActiveSongRecipe === 'function')
      ? String(window.getActiveSongRecipe()?.lead || '').toLowerCase() : '';
    const psyConLeadMelodico = (genre === 'goa' || genre === 'psytrance')
      && activeRecipeLead && activeRecipeLead !== 'acid';
    if (window.ACID_SEQUENCE_ENABLED !== false
        && window.AcidSequenceGenerator
        && typeof window.AcidSequenceGenerator.isReady === 'function'
        && window.AcidSequenceGenerator.isReady()
        && acidGenres.includes(genre)
        && !psyConLeadMelodico) {
      return window.AcidSequenceGenerator;
    }
    // ELECTRÓNICA (+ salsa/latin): generador procedural con MOTIVO que se DESARROLLA
    // (secuencia/inversión/arpegio + continuidad + arco hacia el drop), en vez del n-gram
    // que vagaba y repetía ("no hay evolución ni frases completas"). Misma idea que el
    // maqam/jazz aplicada a la electrónica.
    const electronicGenres = window.ELECTRONIC_MELODY_GENRES || [
      'techno', 'hardtechno', 'minimal', 'industrial', 'dark', 'gabber', 'hardcore',
      'dubstep', 'drumandbass', 'breakbeat', 'drill', 'trance', 'house', 'deephouse',
      'techhouse', 'synthwave', 'edm', 'psytrance', 'goa', 'acid', 'trap',
      // palimpsesto (2026-08-06): sus voces SEGUNDAS (el lead lo reclama el corpus antes
      // de llegar aquí) caían al n-gram que vaga — ahora hablan la lengua del motivo,
      // con su carácter propio (huecos = palabras borradas) en CARACTER_POR_GENERO.
      'palimpsesto',
      // jungle (2026-08-31): es drum'n'bass, y su hermano YA estaba aquí — pero jungle no
      // figuraba en ninguna lista y caía al corpus de folk inglés de `byGenre.pop`.
      'jungle',
    ]; // salsa/latin→jazz; world→pentatónico; hiphop→jazz (boom-bap); afrobeats→pentatónico (highlife); reggaeton→pop (hook dembow)
    if (window.ELECTRONIC_MELODY_ENABLED !== false
        && window.ElectronicMelodyGenerator
        && typeof window.ElectronicMelodyGenerator.isReady === 'function'
        && window.ElectronicMelodyGenerator.isReady()
        && electronicGenres.includes(genre)) {
      return window.ElectronicMelodyGenerator;
    }
    // ORQUESTAL/ACÚSTICO: classical/orchestral/cinematic/newage no tienen datos n-gram
    // propios → antes caían a byGenre.pop (todos sonaban a pop). Generador dedicado con
    // movimiento escalar + arpegios de tríada + desarrollo de motivo (feel acústico).
    // ingravidez incluido: su melodía ahora es la familia ANCESTRAL del generador
    // orquestal (canto modal infinito sobre sus escalas étnicas), no el n-gram genérico.
    // nativeamerican: canto pentatónico/modal ancestral (flauta) — la familia ANCESTRAL
    // del generador orquestal le encaja (como ingravidez), no el n-gram genérico al que caía.
    // ambient: línea modal atmosférica suave en vez del n-gram tipo 'mixed' (afín a newage).
    // gypsyswing/balkan/balkanbeats: violín/clarinete virtuoso gitano-balcánico (familia 'gypsy' del
    // generador: menor armónica + 2ª aumentada + runs manouche), en vez del n-gram
    // genérico al que caían (frases repetitivas, "composiciones pobres").
    const orchestralGenres = window.ORCHESTRAL_MELODY_GENRES
      || ['classical', 'orchestral', 'cinematic', 'newage', 'ingravidez', 'nativeamerican', 'ambient',
        'gypsyswing', 'balkan', 'balkanbeats', 'flamenco', 'asiandub', 'acustico',
        'medieval'];   // 09-08: familia 'monodia' (canto llano), antes n-gram genérico
    if (window.ORCHESTRAL_MELODY_ENABLED !== false
        && window.OrchestralMelodyGenerator
        && typeof window.OrchestralMelodyGenerator.isReady === 'function'
        && window.OrchestralMelodyGenerator.isReady()
        && orchestralGenres.includes(genre)) {
      return window.OrchestralMelodyGenerator;
    }
    return window.MelodyNgramSampler;
  }

  // EL ORQUESTAL CANTA EN LA TONALIDAD (2026-10-18, boletín: clásica «saltarina» 3/3, 33-37 % de paso). El motivo del
  // generador orquestal camina por la escala con memoria entre compases (barStartIndex = el último grado), pero aquí
  // cada compás traducía sus grados desde la RAÍZ DEL ACORDE: el paso de Mi (grado 3 sobre Do) al grado 4 del compás
  // siguiente, sobre Fa, salía Si♭→Si — una 4ª aumentada donde el generador había escrito un grado. Medido en la
  // clásica: 87 de los 215 saltos de 4ª o más caían justo en la frontera del compás. Un melodista clásico piensa la
  // línea en la tonalidad y el acorde lo cuida la parte fuerte (FuerteEsAcorde). Knob: ORQUESTAL_CANTA_EN_LA_TONALIDAD.
  // + MEDIEVAL (2026-12-25, juez de caras: canto llano 49/47/42/64 % de paso, su carta pide ≥70 %). La monodia entró en
  // las familias que caminan el 12-03 y no aquí: espiado etapa a etapa en canto llano 1, la voz sale del generador con
  // 78 % de paso y de este compositor con 56 %; de 97 cruces de barra, 52 eran un grado al salir del generador y 22 al
  // salir de aquí, porque cada compás se recontaba desde la raíz de su acorde (bordón I-♭VII) y la frase se trasladaba.
  const GENEROS_QUE_CANTAN_EN_LA_TONALIDAD = /^(classical|orchestral|cinematic|medieval)$/;
  // LA TOPLINE DE TRANCE TAMBIÉN (2026-11-18, «trance saltarín»). El mismo fallo en el generador electrónico: su línea camina
  // por grados con memoria entre compases, y aquí cada compás la volvía a contar desde la raíz del acorde, así que cada cambio
  // de acorde trasladaba la frase entera. Espiado en el arnés, trance 1-6 con el generador: salía del generador con 22 % de
  // paso y 35 % de saltos, cuando sus grados (en Node) iban al 66 % de paso. El acorde lo cuida la parte fuerte (FuerteEsAcorde,
  // en trance el 1 y el 3). Trance y, desde el 11-21, los tres que mejoraron medidos (abajo).
  // EXTENDIDO A techhouse, drumandbass y jungle (2026-11-21, tanda nocturna 11-19, 12 canciones × base/ext por género con
  // el generador forzado): jungle gana 8/1 (paso 43→46, repetidas 19→16, reposo 75→81), techhouse paso 35→40, cumbre
  // 51→62, reposo 64→71; drumandbass 5/2. Fuera a propósito: house, synthwave, edm y breakbeat EMPEORAN; trap, drill y
  // dubstep no cambian; deephouse sin lead legible. Los hipnóticos (techno, minimal…) loopean el riff con el clip adrede.
  const GENEROS_ELECTRONICOS_QUE_CANTAN_EN_LA_TONALIDAD = /^(trance|techhouse|drumandbass|jungle)$/;
  function electronicoCantaEnLaTonalidad() {
    return GENEROS_ELECTRONICOS_QUE_CANTAN_EN_LA_TONALIDAD.test(String((window.state || {}).autoComposerGenre || '').toLowerCase());
  }
  function orquestalCantaEnLaTonalidad() {
    if (window.ORQUESTAL_CANTA_EN_LA_TONALIDAD === false) return false;
    return GENEROS_QUE_CANTAN_EN_LA_TONALIDAD.test(String((window.state || {}).autoComposerGenre || '').toLowerCase());
  }
  function samplerUsesChordRootAsTonic(sampler) {
    // Estos generadores procedurales describen grados como escala local
    // (1, b3, 5...) pero su toMidi no interpreta el cifrado romano. Si les pasamos
    // siempre keyRootMidi, la frase conserva color modal pero no aterriza sobre la
    // progresion real. Para ellos usamos chordRootMidi como "tónica local" del clip.
    return (sampler === window.ElectronicMelodyGenerator && !electronicoCantaEnLaTonalidad())
      || sampler === window.AcidSequenceGenerator
      || (sampler === window.OrchestralMelodyGenerator && !orquestalCantaEnLaTonalidad())
      || falsetaDeTonicaYDominante(sampler);
  }
  // EL TANGUILLO LLEVA LA FALSETA AL ACORDE (2026-10-17). En los palos frigios la falseta piensa en la tónica y la
  // cadencia la hace el compás; en el tanguillo, ya sobre tónica y dominante (registro-y-atril-data, FLAMENCO_TANGUILLO),
  // la falseta seguía en la tónica sobre los compases de dominante: 51 % de notas en la parte fuera del acorde sin
  // resolver. Ahí la falseta toma la raíz del compás como tónica local. Mismo knob: TANGUILLO_TONICA_DOMINANTE.
  function falsetaDeTonicaYDominante(sampler) {
    if (sampler !== window.FlamencoFalsetaGenerator || window.TANGUILLO_TONICA_DOMINANTE === false) return false;
    const receta = window.UtilesDeClipMidi && typeof window.UtilesDeClipMidi.recetaVivaDeCancion === 'function'
      ? window.UtilesDeClipMidi.recetaVivaDeCancion() : {};
    return String((receta && receta.subgenre) || '').toLowerCase() === 'tanguillo';
  }

  // LOS GRADOS DEL SOLISTA, CONTADOS DESDE EL ACORDE PERO DENTRO DE LA ESCALA (2026-10-06,
  // revisión de compositores). El electrónico y el orquestal piensan sus grados en el modo de la
  // CANCIÓN ('b3' en La menor) y aquí se traducían desde la RAÍZ DEL ACORDE: sobre el III (Do) de
  // La menor, el reposo 'b3' salía Mi♭ y el cuantizado lo bajaba a Re; el arpegio 1-b3-5-b7 sonaba
  // Do-Re-Sol-La. Ni el reposo ni el arpegio caían en notas del acorde, que era lo que la raíz del
  // acorde venía a garantizar. Ahora cada grado es un número de PASOS de la escala de la canción
  // contados desde la raíz del acorde: el 'b3' (tercer paso) sobre Do es Mi, la 3ª real del acorde.
  // Si el grado es cromático o la raíz es prestada (fuera de escala), devuelve null y manda la
  // traducción de siempre.
  // OPT-IN (medido el 10-06 con el lector apoyo-del-solista, 5 canciones × 5 géneros, control con todo
  // apagado): NEUTRO en conjunto, 69 % → 66 % de notas del acorde en la parte; sube cinematic, house y
  // dnb, baja trance y psytrance, y la varianza entre canciones pesa más que el cambio. Correcto en
  // teoría, sin mejora medible: lo decide el oído. Knob: window.SOLISTA_GRADOS_DESDE_ESCALA = true.
  function gradoDiatonicoDesdeAcorde(sampler, degree, chordSymbol, chordRootMidi, keyRootMidi, scaleIntervals) {
    // EN EL RAGA, SIEMPRE (2026-10-26, censo SALTARINA en asiandub tabla-step/steppers: 40 % de paso). El generador
    // orquestal piensa el raga en bhairav (1 b2 3 4 5 b6 7: dos huecos de tres semitonos) y la canción vive en frigio o
    // árabe; traducido por semitonos y cuantizado, un grado de bhairav caía en una tercera del frigio una de cada tres
    // veces. Contado en pasos de la escala viva, un grado es un grado. Medido en tabla-step: paso 40 → 52 %. Para el
    // resto sigue siendo opt-in (el 10-06 salió neutro). Knob: window.SOLISTA_GRADOS_DESDE_ESCALA (false lo apaga también aquí).
    // Solo asiandub: en indian, medido con y sin, el paso no cambia (65-76 %) y en una cara suben los saltos (39 → 53).
    const generoDeRaga = /^(asiandub)$/.test(String((window.state || {}).autoComposerGenre || '').toLowerCase());
    if (window.SOLISTA_GRADOS_DESDE_ESCALA !== true && !(generoDeRaga && window.SOLISTA_GRADOS_DESDE_ESCALA !== false)) return null;
    if (sampler !== window.ElectronicMelodyGenerator && sampler !== window.OrchestralMelodyGenerator) return null;
    const raizDelAcorde = Number(chordRootMidi);
    if (!Number.isFinite(raizDelAcorde) || !Number.isFinite(keyRootMidi)) return null;
    // Los pasos se cuentan en la escala MADRE de siete: en una pentatónica, dos pasos desde el ii
    // son una 4ª, no una 3ª (medido el 10-06: con la escala de la melodía, el apoyo de house cayó
    // del 58 al 30 %). Es el mismo criterio que acordeDiatonicoDesde (ARREGLO_ESCALAS_CORTAS).
    const aClases = (lista) => [...new Set(lista.map((s) => ((Number(s) % 12) + 12) % 12))].sort((a, b) => a - b);
    const madre = typeof window.gradosArmonicosVivos === 'function' ? window.gradosArmonicosVivos('gradoDiatonicoDesdeAcorde') : null;
    const deJuicio = typeof window.gradosParaJuzgarAfinacion === 'function' ? window.gradosParaJuzgarAfinacion('gradoDiatonicoDesdeAcorde') : null;
    const viva = (typeof window.getLiveScaleDegrees === 'function') ? window.getLiveScaleDegrees() : null;
    const candidatas = [madre, deJuicio, viva && viva.semis, scaleIntervals].filter(Array.isArray).map(aClases);
    const escala = candidatas.find((lista) => lista.length === 7) || null;
    if (!escala) return null;
    // El grado tal como lo pensó el generador, en semitonos desde la tónica (con su sufijo de octava).
    const desplazamiento = sampler.toMidi(degree, chordSymbol, keyRootMidi) - keyRootMidi;
    if (!Number.isFinite(desplazamiento)) return null;
    const octavas = Math.floor(desplazamiento / 12);
    const pasoDelGrado = escala.indexOf(((desplazamiento % 12) + 12) % 12);
    const pasoDeLaRaiz = escala.indexOf((((raizDelAcorde - keyRootMidi) % 12) + 12) % 12);
    if (pasoDelGrado < 0 || pasoDeLaRaiz < 0) return null;
    const semitonosDelPaso = (paso) => escala[paso % escala.length] + 12 * Math.floor(paso / escala.length);
    return raizDelAcorde + semitonosDelPaso(pasoDeLaRaiz + pasoDelGrado) - semitonosDelPaso(pasoDeLaRaiz) + 12 * octavas;
  }

  function getSamplerName(sampler) {
    if (sampler === window.MaqamMelodyGenerator) return "MaqamMelodyGenerator";
    if (sampler === window.FlamencoFalsetaGenerator) return "FlamencoFalsetaGenerator";
    if (sampler === window.JazzMelodyGenerator) return "JazzMelodyGenerator";
    if (sampler === window.PentatonicMelodyGenerator) return "PentatonicMelodyGenerator";
    if (sampler === window.PopMelodyGenerator) return "PopMelodyGenerator";
    if (sampler === window.AcidSequenceGenerator) return "AcidSequenceGenerator";
    if (sampler === window.ElectronicMelodyGenerator) return "ElectronicMelodyGenerator";
    if (sampler === window.OrchestralMelodyGenerator) return "OrchestralMelodyGenerator";
    if (sampler === window.MelodyNgramSampler) return "MelodyNgramSampler";
    return "UnknownMelodyGenerator";
  }

  // Genera melody aprendida para un clip. Retorna null si no aplica.
  // Encapsula: resolución de chord symbol, sampling, scale-fit, voice-leading,
  // cross-bar continuity, section profile, y duplicate prevention.
  // ============================================================
  // APOYO Y PASO — cuánto se atreve la capa según el idioma
  // ============================================================
  // La regla apoyo/paso es de música CANTADA: una línea que respira, con notas
  // que pesan y notas que pasan. En la electrónica de motor (acid, techno,
  // gabber, dnb…) la igualdad rítmica NO es un defecto, es el idioma: el 16avo
  // continuo de una 303 o el pulso plano de un techno son la firma del género y
  // darles relieve los estropearía. Por eso ahí la capa se queda a cero.
  const APOYO_INTENSIDAD_POR_GENERO = {
    // ESTO ESTUVO A CERO Y ERA UN ERROR (2026-08-30). Se dejó la electrónica entera fuera
    // con el argumento de que "ahí la igualdad rítmica es el idioma". El usuario, oyendo:
    // "en lo electrónico también hay fraseo y suena simple muchas veces" — y tiene razón.
    // Una 303 o un stab de techno tienen acentos y notas que pesan más que otras; lo que no
    // tienen es rubato. Que el motor sea continuo no quiere decir que todas las notas valgan
    // lo mismo. Ahora ninguno está a cero: los de motor van bajos (el pulso sigue mandando)
    // y los melódicos, al nivel del resto del catálogo.
    acid: 0.2, goa: 0.25, psytrance: 0.25, hardtechno: 0.25, techno: 0.3, minimal: 0.3,
    gabber: 0.2, hardcore: 0.2, industrial: 0.3, drumandbass: 0.35, dubstep: 0.35,
    // Idiomas con fraseo propio muy marcado: se roza, no se reescribe.
    flamenco: 0.25, arabic: 0.25, indian: 0.25, balkan: 0.3, gypsyswing: 0.3,
    // Cantables: es donde la escalera se oye como defecto.
    pop: 0.65, rock: 0.65, hardrock: 0.6, punk: 0.6, metal: 0.6, blues: 0.65,
    reggae: 0.6, ska: 0.6, soul: 0.7, funk: 0.55, jazz: 0.5, acustico: 0.7,
    celtic: 0.6, medieval: 0.6, classical: 0.7, orchestral: 0.7, cinematic: 0.7,
    country: 0.65, gospel: 0.7, bossanova: 0.55, salsa: 0.5, latin: 0.5,
  };
  const APOYO_INTENSIDAD_DEFECTO = 0.5;

  function intensidadApoyoParaGenero(genreKey) {
    if (window.APOYO_Y_PASO === false) return 0;
    const clave = String(genreKey || '').toLowerCase();
    // Sub-géneros con guion (celtic-jig, medieval-danza…) heredan de su familia.
    const familia = clave.split('-')[0];
    const valor = Number.isFinite(Number(APOYO_INTENSIDAD_POR_GENERO[clave]))
      ? APOYO_INTENSIDAD_POR_GENERO[clave]
      : APOYO_INTENSIDAD_POR_GENERO[familia];
    const elegida = Number.isFinite(Number(valor)) ? Number(valor) : APOYO_INTENSIDAD_DEFECTO;
    // Knob global para A/B a oído: window.APOYO_Y_PASO_INTENSIDAD escala todo.
    const escala = Number.isFinite(Number(window.APOYO_Y_PASO_INTENSIDAD))
      ? Math.max(0, Math.min(1, Number(window.APOYO_Y_PASO_INTENSIDAD))) : 1;
    return elegida * escala;
  }

  // EL TURNAROUND CAE DONDE ACABA EL CORO (2026-12-25). El compás del coro de blues era el de la canción módulo 12, y la
  // canción empieza con cuatro de intro: el solista bajaba a cerrar (b7-5-4-b3-1) en el octavo compás de los doce, sobre la
  // tónica, y en el duodécimo —el V, donde la banda sí da la vuelta— seguía de largo. La banda cuenta su armonía por el
  // compás dentro de la sección (getBandChordOffsetForBar): se cuenta igual.
  function compasEnElCoro(genero, compas) {
    const seccion = genero === 'blues' && window.BandComposer && typeof window.BandComposer.getCurrentSection === 'function'
      ? window.BandComposer.getCurrentSection(genero, compas) : null;
    const enLaSeccion = seccion ? Number(seccion.barInSection) : NaN;
    return (Number.isFinite(enLaSeccion) ? enLaSeccion : compas) % 12;
  }

  function generateMelodyForClip(clip, ctx) {
    if (!isEnabled()) return null;
    // ASIA DE SEGUNDO GÉNERO (2026-12-15): se guarda con su nombre (capas-del-alma lo espera así) y llega aquí como
    // 'asia', que ningún generador conoce; caía en el de la base (techno + asia: n-grama de techno con el dizi). Escribe
    // como su tronco, world, igual que cuando es el género principal.
    const genre = String(ctx?.genre || 'pop').toLowerCase() === 'asia' ? 'world' : String(ctx?.genre || 'pop').toLowerCase();
    const sampler = pickMelodySampler(genre);
    if (!sampler || !sampler.isReady()) return null;
    // POOL MELÓDICO POR SUB-GÉNERO CELTA: irlandés/escocés tienen modelo n-gram propio
    // (jigs/reels vs strathspeys reales, entrenados desde TheSession/Nottingham). El resto
    // de sub-géneros (vasco/gaélico/gallego) y celta sin receta usan el pool 'celtic'
    // genérico. Solo cambia la CLAVE del modelo; el sampler sigue siendo el n-gram.
    let melodyModelGenre = genre;
    if (genre === 'celtic') {
      const celtaRecipe = ((window.state || {}).autoComposerSongRecipe || {});
      const celtaSub = String(celtaRecipe.subgenre || '').toLowerCase();
      const celtaName = String(celtaRecipe.name || '').toLowerCase();
      if (/slip/.test(celtaName)) melodyModelGenre = 'celtic-slipjig';
      else if (/(jig|muneira|muin|muiñ|arin|fandango|hanter)/.test(celtaName)) melodyModelGenre = 'celtic-jig';
      else if (celtaSub === 'irlandes' || celtaSub === 'escoces') melodyModelGenre = 'celtic-' + celtaSub;
    }
    // POOL MELÓDICO POR SUB-GÉNERO MEDIEVAL. Mismo patrón que el celta, y sin esto los
    // cuatro submodelos entrenados (monodia/danza/cantiga/arsnova) NO se usarían nunca:
    // el sampler recibiría siempre 'medieval' y los cuatro serían trabajo tirado.
    // La distinción importa de verdad aquí — una cantiga de Alfonso X y un saltarello
    // italiano son repertorios distintos, y ars nova es el único que admite terceras.
    if (genre === 'medieval') {
      const recetaMed = ((window.state || {}).autoComposerSongRecipe || {});
      const subMed = String(recetaMed.subgenre || '').toLowerCase();
      if (subMed === 'monodia' || subMed === 'polifonia' || subMed === 'cortes') melodyModelGenre = 'medieval-monodia';
      else if (subMed === 'danza') melodyModelGenre = 'medieval-danza';
      else if (subMed === 'andalusi' || subMed === 'danza-cantada') melodyModelGenre = 'medieval-cantiga';
      else if (subMed === 'arsnova') melodyModelGenre = 'medieval-arsnova';
    }
    // Maqam (arabic): el MaqamMelodyGenerator ES la voz estructural del taqsim,
    // no una capa "aprendida" opcional. Debe gobernar SIEMPRE el lead.
    const isMaqam = sampler === window.MaqamMelodyGenerator;
    // El AcidSequenceGenerator (goa/psy/acid) tiene la octava (+12) y los slides como
    // FIRMA; el voice-leading y el plegado por ventana de abajo los cancelarían
    // (dejando el lead acid plano), así que se exime igual que el maqam.
    const isAcid = sampler === window.AcidSequenceGenerator;

    // Duplicate prevention: solo una voz lead por POSICION de clip en el ciclo.
    // Antes la clave era literalmente "lead", así que el primer clip lead de la
    // ventana consumía el permiso y todos los clips lead posteriores caían al
    // fallback/riff. Resultado audible: el arreglo avanzaba, pero el lead repetía
    // el mismo bloque en cada tramo. La clave por start/duración mantiene el guard
    // contra varios solistas simultáneos en el mismo clip sin bloquear el resto
    // de la canción.
    const duplicateKey = [
      'lead',
      Math.max(0, Math.round(Number(clip?.startBar) || 0)),
      Math.max(1, Math.round(Number(clip?.durationBars) || 1)),
      String(ctx?.section || 'loop').toLowerCase(),
    ].join(':');
    // EL MISMO CLIP REESCRITO NO ES UN DUPLICADO (2026-10-07, huecos de idioma: la guitarra solista de salsa y
    // latin caía a ClipNotes en 4 de cada 6 clips con notas). Este registro existe para que dos pistas
    // solistas no escriban dos melodías independientes en la misma ventana; la clave no llevaba la pista,
    // así que cuando el MISMO clip se reescribía dentro del mismo milisegundo (el embudo tiene 23 llamadores
    // y beginSyncCycle etiqueta el ciclo con Date.now) se tomaba a sí mismo por la segunda pista: el modelo
    // devolvía null y la copia genérica de la melodía pisaba el solo. Ahora la ventana recuerda qué pista la
    // reclamó y solo cierra el paso a OTRA. Knob: window.LEAD_REESCRITO_NO_ES_DUPLICADO = false.
    const pistaDuenaDeLaVentana = String((clip && clip.trackId) || '');
    if (state.syncLeadsSeen.has(duplicateKey)
        && !(window.LEAD_REESCRITO_NO_ES_DUPLICADO !== false && state.syncLeadsDueno.get(duplicateKey) === pistaDuenaDeLaVentana)) {
      state.stats.melodiesSkippedDuplicate += 1;
      return null;
    }

    // 0.9 (antes 0.3): el modelo n-gram entrenado genera la melodía el 90% de los
    // compases. Con 0.3, el 70% caía a una frase canónica FIJA que se repetía →
    // "todo el rato igual". Subirlo deja que la variedad del modelo realmente suene
    // (la generación es asumible en CPU desktop). Override: window.LEARNED_MELODY_CHANCE.
    // 1 (2026-11-18; antes 0,9): el 10 % restante ya no caía a una «frase canónica» sino a la copia del búfer de melodía
    // (ClipNotes), que no sabe nada de la frase que lleva la pista y depende del instante en que se copia. Medido en
    // canción entera: 8 de 84 compases del solista en blues y en una balada de pop, 2 de 80 en rock; sin el sorteo los
    // escribe su generador y los lectores de melodía dan lo mismo (paso 48 → 48 %, 67 → 68 %; reposo 40 → 42 %, 83 → 79 %).
    // Para el riff hipnótico y el maqam el sorteo ya estaba quitado por lo mismo. El knob sigue: 0,9 lo devuelve.
    const learnedChance = Number.isFinite(Number(window.LEARNED_MELODY_CHANCE))
      ? Number(window.LEARNED_MELODY_CHANCE)
      : 1;
    // Para maqam NO se aplica el dado: si no, el resto caería al fallback genérico.
    // Tampoco para el riff HIPNÓTICO (2026-08-06): el dado tiraba el 10% de los clips
    // al fallback de ClipNotes — el riff desaparecía un clip entero EN PLENO CHORUS y
    // volvía después (medido: 1 de 8 clips de techno). La identidad del loop pesa más
    // que la variedad que ese 10% aportaba.
    const esRiffHipnoticoSC = !!(window.ElectronicMelodyGenerator
      && typeof window.ElectronicMelodyGenerator.esGeneroRiffHipnotico === 'function'
      && window.ElectronicMelodyGenerator.esGeneroRiffHipnotico(genre));
    const compasDeLaTirada = Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
    if (!isMaqam && !esRiffHipnoticoSC
        && (learnedChance <= 0 || tiradaDelSolista('frase-aprendida', pistaDuenaDeLaVentana, compasDeLaTirada) >= learnedChance)) return null;

    const trackId = String(clip?.trackId || '');
    const keyRootMidi = Number(ctx?.keyRootMidi) || 48;
    const sectionName = String(ctx?.section || 'loop').toLowerCase();
    const chordSymbol = resolveChordSymbol({
      chordRootMidi: ctx?.chordRootMidi,
      keyRootMidi,
      scaleName: ctx?.scaleName
    });

    // Section profile (centerPitch, temperature, pitchRangeMax, resetOnTransition).
    const sectionAware = true;
    const sectionProfiles = window.AUTO_COMPOSER_SECTION_MELODY_PROFILES || {};
    const sectionProfile = sectionAware ? (sectionProfiles[sectionName] || {}) : {};
    const sectionTempMult = Number.isFinite(sectionProfile.temperature) ? sectionProfile.temperature : 1;
    const sectionMaxPitch = Number.isFinite(sectionProfile.pitchRangeMax) ? sectionProfile.pitchRangeMax : 84;
    const sectionCenterPitch = Number.isFinite(sectionProfile.centerPitch) ? sectionProfile.centerPitch : null;
    const resetOnTransition = sectionAware && sectionProfile.resetOnTransition === true && sectionCenterPitch !== null;

    // BLUES (y pentatónicos): pasar SECCIÓN y BPM al generador para que el solo se note
    // (registro/densidad) y la densidad escale inverso al tempo. Locales a esta llamada;
    // el generador los usa solo si sus flags están activos (BLUES_SOLO/BLUES_TEMPO_DENSITY).
    const isSoloSection = sectionName === 'solo';
    const liveBpm = Number(window.state && window.state.bpm) || null;

    const genreTemp = (window.AUTO_COMPOSER_LEARNED_HARMONY || {})[genre]?.temperature || 1;
    // Piso de temperatura: combos género×sección bajos (arabic 0.85 × intro 0.80 ≈
    // 0.68, ambient × intro ≈ 0.52) volvían la melodía casi determinista → misma
    // frase cada compás. Un piso garantiza variedad suficiente sin caos por arriba.
    const tempFloor = Number.isFinite(Number(window.LEARNED_MELODY_TEMP_FLOOR))
      ? Number(window.LEARNED_MELODY_TEMP_FLOOR) : 0.9;
    const combinedTemperature = Math.max(tempFloor, genreTemp * sectionTempMult);

    // Samplear frase ritmica (preferente) o legacy por cuenta de notas.
    const useRhythmic = typeof sampler.generateRhythmicPhrase === 'function';
    let degrees = [];
    let durations = [];
    // Reloj de DESARROLLO (arco de clímax), DESACOPLADO del loop de 32 bars (usa
    // barsSinceGenreChange, continuo). Arco por ciclo de 48 bars: crece al clímax (75%)
    // y resuelve. Antes solo lo recibía el maqam; ahora TODOS los géneros, para que sus
    // frases tengan arco de tensión: jazz lo usa para densidad (bebop runs al clímax),
    // el pentatónico activa su densidad por desarrollo (estaba dormida), y los demás
    // (n-gram) lo ignoran sin efecto.
    // Incluir la POSICIÓN del clip (clip.startBar) en el reloj de desarrollo: sin esto
    // TODOS los clips de la ventana se regeneraban con el MISMO punto del arco (el del
    // playhead GLOBAL) → frases uniformes a lo largo de la ventana ("al final siempre la
    // misma melodía, en todos los géneros"). Sumando clip.startBar, cada posición recibe
    // una fase distinta del arco → la melodía EVOLUCIONA de principio a fin de la ventana.
    // EN EL COMPÁS DE LA CANCIÓN (2026-12-25). `clip.startBar` es local a la ventana del arreglo: al agotarla vuelve a 0, y el
    // arranque de la canción (el reloj de abajo) está en el transporte. Desde la segunda canción de una sesión el arco se
    // quedaba en el principio y el solista volvía a tirar los dados —y en trance y jungle a recuperar la foto del motivo—
    // de compases que ya habían sonado. El compás del clip más las vueltas de la ventana es el que se oye.
    const compasMusicalDelClip = window.UtilesDeClipMidi && window.UtilesDeClipMidi.compasMusicalDelClip;
    const clipStartBar = typeof compasMusicalDelClip === 'function'
      ? compasMusicalDelClip(clip) : Math.max(0, Math.round(Number(clip && clip.startBar) || 0));
    const songLengthRaw = (typeof normalizeAutoComposerSongLengthBars === 'function')
      ? normalizeAutoComposerSongLengthBars(window.state && window.state.autoComposerSongLengthBars)
      : null;
    const longFormBars = Number(window.state && window.state.autoComposerLongFormBars);
    // CLÍMAX ÚNICO (Fase 3, auditoría 07-23): el reloj de development iba por SU CUENTA
    // (ciclo propio 48-128 + drift) — otro de los 4 relojes desacoplados que hacían que la nota
    // más aguda de la canción fuera EMERGENTE. Con el reloj canónico publicado (reloj unificado
    // r174), el development se ANCLA al ciclo de la CANCIÓN: pico al 75% del arco real, una vez.
    // Sin reloj canónico, cae al ciclo propio anterior (con drift).
    let development;
    const clockCancion = (typeof window.getAutoComposerCycleClock === 'function')
      ? window.getAutoComposerCycleClock() : null;
    if (clockCancion && Number.isFinite(clockCancion.totalBars) && clockCancion.totalBars > 0) {
      // clipStartBar es el compás donde SONARÁ el clip, en la misma línea temporal que el reloj
      // canónico — el development se calcula para el compás DESTINO, no el de escritura.
      const relDev = Math.max(0, clipStartBar - clockCancion.startBar)
        + Math.max(0, Math.round(Number(window.state?.autoComposerDesplazamientoDeCancion) || 0));   // el drop adelantado
      const faseCancion = (relDev % clockCancion.totalBars) / clockCancion.totalBars;
      development = faseCancion < 0.75 ? (faseCancion / 0.75) : (1 - (faseCancion - 0.75) / 0.25);
    } else {
      const developmentCycleBars = Math.max(48, Math.min(128,
        Number.isFinite(Number(songLengthRaw)) ? Number(songLengthRaw)
          : (Number.isFinite(longFormBars) && longFormBars > 0 ? longFormBars : 96)
      ));
      const barsDesde = Math.max(0, Number(window.state && window.state.autoComposerBarsSinceGenreChange) || 0) + clipStartBar;
      const cycleNo = Math.floor(barsDesde / developmentCycleBars);
      const cycleDrift = (cycleNo % 4) * 0.07;
      const faseCiclo = ((barsDesde % developmentCycleBars) / developmentCycleBars + cycleDrift) % 1;
      development = faseCiclo < 0.75 ? (faseCiclo / 0.75) : (1 - (faseCiclo - 0.75) / 0.25);
    }
    // ÉXTASIS / CLÍMAX GENERALIZADO (07-25, "a algunos géneros les falta clímax, momento álgido, emoción,
    // ir todos a una"): 'development' (arco de POSICIÓN, pico al 75%) es SUAVE; la energía macro por FASE
    // (apply-macro-structure: peak/drop 1.16, build ramp) tiene picos FUERTES que los generadores de
    // melodía NO leían (solo flamenco, r225). Amplificamos development con la energía que EXCEDE el groove
    // (~0.55) → en el pico la melodía se intensifica de verdad (más ornamentación/picado/carreras) SIN
    // subir el suelo (el intro sigue calmado, el arco se conserva). Punto único → todos los generadores que
    // usan 'development' (pentatonic/jazz/orchestral/maqam/electronic) suben al clímax.
    // OJO: `state` aquí es el privado del módulo; la energía de la canción vive en window.state (leída del privado
    // daba siempre el 0,55 de reserva: exceso cero, y el refuerzo de clímax no actuó nunca).
    const energiaMacroClimax = Math.max(0, Math.min(1, Number(window.state?.autoComposerEnergy) || 0.55));
      const excesoSobreGroove = Math.max(0, energiaMacroClimax - 0.55);   // solo lo que pasa del groove pega
      development = Math.min(1, (Number(development) || 0) + excesoSobreGroove * 1.6);
    // LONGITUD DEL CLIP: generar melodía para TODOS los compases del clip, no uno
    // suelto. Antes se generaba siempre barDuration:16 (1 compás); en clips LARGOS
    // ese único compás se repetía/rellenaba toda la duración → "varía un rato y
    // luego genera clips largos repitiendo la melodía". Ahora generamos compás a
    // compás (el motivo del maqam/n-gram CONTINÚA entre llamadas) → una línea larga
    // que evoluciona en vez de un compás en bucle. Cap a 16 compases (CPU).
    const STEPS_PER_BAR = 16;
    const rawClipBars = Math.round(Number(clip?.durationBars) || 1);
    const clipBars = Math.max(1, Math.min(16, rawClipBars));
    // COHERENCIA ARMÓNICA POR-COMPÁS: el caller (refresh-managed-clip-midi) puede pasar
    // chordRootMidiPerBar — el root del acorde de CADA compás del clip (siguiendo la
    // progresión). Sin esto, el lead se quedaba en el acorde del PRIMER compás durante
    // todo el clip mientras la rítmica sí cambiaba de acorde → choque (bajo/melodía "no
    // encajan"). Calculamos el símbolo efectivo por compás y rastreamos a qué compás
    // pertenece cada degree para convertirlo a pitch con SU acorde. Si no llega el array
    // (1 solo acorde, géneros no-banda), barChordSymbols == chordSymbol → idéntico al
    // comportamiento previo (sin riesgo en el caso común).
    const chordRootMidiPerBar = Array.isArray(ctx?.chordRootMidiPerBar) ? ctx.chordRootMidiPerBar : null;
    const chordSymbolForBar = (barIdx) => {
      if (!chordRootMidiPerBar || !chordRootMidiPerBar.length) return chordSymbol;
      const barRoot = chordRootMidiPerBar[Math.min(barIdx, chordRootMidiPerBar.length - 1)];
      if (!Number.isFinite(Number(barRoot))) return chordSymbol;
      return resolveChordSymbol({ chordRootMidi: barRoot, keyRootMidi, scaleName: ctx?.scaleName });
    };
    const barChordSymbols = [];
    const degreeBarIndex = []; // paralelo a `degrees`: a qué compás pertenece cada degree
    // GA DE MELODÍA (melody-fitness.js): selección por fitness por compás, en 2 modos.
    // - COMPLETO (mejor-de-N + mutación): solo el n-gram puro (MelodyNgramSampler),
    //   que es sin-estado entre llamadas → K candidatas gratis.
    // - SOLO-MUTACIÓN: los generadores procedurales CON estado entre llamadas
    //   (electronic P/R, pentatónico, jazz, orchestral) se llaman UNA vez (su estado
    //   avanza igual que sin GA) y solo compiten las mutaciones (rotación/aire) con
    //   margen. Fuera del GA: maqam (taqsim) / acid (firma octava+slides) por
    //   estructura propia, y pop (mutarle el HOOK le mata la identidad pegadiza).
    // El fingerprint del compás previo alimenta el anti-clon (evita tiling en el clip).
    const gaDisponible = window.MELODY_GA !== false
      && window.MelodyFitness && typeof window.MelodyFitness.pickBestPhrase === 'function'
      && !(typeof IS_MOBILE_DEVICE !== 'undefined' && IS_MOBILE_DEVICE);
    const gaModoCompleto = gaDisponible && sampler === window.MelodyNgramSampler;
    // El motivo de minimal ya es la frase entera, con sus silencios: ni el GA ni el apoyo-y-paso lo retocan.
    const esMotivoDeMinimal = sampler === window.ElectronicMelodyGenerator && sampler.escribeMotivoDeMinimal(melodyModelGenre, trackId);
    // La línea orquestal que camina por grados tampoco: la rotación y el aire le parten el paso (ver elGaNoRetocaLaLinea).
    // …ni la voz de bossa que JazzMelodyGenerator escribe por grados porque la cara la nombra (`vocesPorGrados`).
    const esVozDeJazzPorGrados = sampler === window.JazzMelodyGenerator && Boolean(window.OrchestralMelodyGenerator?.laCaraLaCantaPorGrados?.(trackId));
    const esLineaQueCamina = esVozDeJazzPorGrados || (sampler === window.OrchestralMelodyGenerator && sampler.elGaNoRetocaLaLinea(melodyModelGenre));
    const gaModoMutacion = gaDisponible && !gaModoCompleto && !isMaqam && !isAcid
      && sampler !== window.PopMelodyGenerator && !esMotivoDeMinimal && !esLineaQueCamina;
    const melodyGaActivo = gaModoCompleto || gaModoMutacion;
    let gaPrevFingerprint = null;
    // ESTRUCTURA AABB (forma de tonada) para celta: en vez de un compás nuevo e
    // independiente cada vez (que suena "sin forma, simplón"), las tonadas irlandesas
    // REPITEN frases en bloques de 2 compases (A A B B). El bloque impar copia el par
    // anterior con la última nota cerrada a la tónica (el contraste abierto/cerrado típico
    // de reels/jigs). Los grados son RELATIVOS → al reinterpretarse sobre el acorde del
    // compás dan la heterofonía modal. Reversible: CELTA_AABB (inlineado el 2026-10-16: siempre activo) = false.
    const usarAabbCelta = /^celtic/.test(String(melodyModelGenre || ''));
    const barFrases = [];
    for (let barIdx = 0; barIdx < clipBars; barIdx += 1) {
      const barChordSymbol = chordSymbolForBar(barIdx);
      barChordSymbols[barIdx] = barChordSymbol;
      let barDegrees = null;
      let barDurations = null;
      // Compás de REPETICIÓN del AABB: copia el compás equivalente del bloque anterior
      // (2 atrás) en vez de generar uno nuevo. Cierra a la tónica el compás que termina
      // el bloque repetido (cadencia), dejando "pregunta/respuesta" como una tonada real.
      if (usarAabbCelta && barIdx >= 2 && (Math.floor(barIdx / 2) % 2 === 1) && barFrases[barIdx - 2]) {
        const fuente = barFrases[barIdx - 2];
        barDegrees = fuente.degrees.slice();
        barDurations = fuente.durations.slice();
        if ((barIdx % 2 === 1) && barDegrees.length) barDegrees[barDegrees.length - 1] = '1';
      }
      if (!barDegrees && useRhythmic && melodyGaActivo) {
        const seleccionGa = window.MelodyFitness.pickBestPhrase({
          azar: () => tiradaDelSolista('aire', pistaDuenaDeLaVentana, clipStartBar + barIdx),
          generar: () => sampler.generateRhythmicPhrase(melodyModelGenre, barChordSymbol, {
            barDuration: STEPS_PER_BAR,
            temperature: combinedTemperature,
            development,
            section: sectionName,
            isSolo: isSoloSection,
            bpm: liveBpm,
            barInCycle: compasEnElCoro(genre, clipStartBar + barIdx),
            voice: trackId,                     // motivo POR VOZ (orchestral-melody)
            absBar: clipStartBar + barIdx,      // avance de frase por compás REAL, no por llamada del GA
            // Compases que quedan de VENTANA (este incluido): el generador de frases
            // multi-compás (falseta) lo usa para que la cadencia caiga DENTRO del clip
            // — sin esto, el último compás enunciaba una frase que el loop cortaba.
            barsRestantesEnClip: clipBars - barIdx
          }),
          toMidi: (degree) => sampler.toMidi(degree, barChordSymbol, 60),
          prevFingerprint: gaPrevFingerprint,
          candidates: Number(window.MELODY_GA_CANDIDATES) || 4,
          stepsPorCompas: STEPS_PER_BAR,
          soloMutacion: gaModoMutacion,
          // celta: que el GA priorice el movimiento conjunto (no elija la frase arpegiada).
          conjuntoFuerte: window.CELTA_CONJUNCT_BIAS !== 0 && /^celtic/.test(String(melodyModelGenre || ''))
        });
        if (seleccionGa && seleccionGa.degrees.length > 0) {
          barDegrees = seleccionGa.degrees;
          barDurations = seleccionGa.durations;
          gaPrevFingerprint = seleccionGa.fingerprint;
          state.stats.melodyGaBars = (state.stats.melodyGaBars || 0) + 1;
        }
      }
      if (!barDegrees && useRhythmic) {
        const rhythmic = sampler.generateRhythmicPhrase(melodyModelGenre, barChordSymbol, {
          barDuration: STEPS_PER_BAR,
          temperature: combinedTemperature,
          development,
          section: sectionName,
          isSolo: isSoloSection,
          bpm: liveBpm,
          barInCycle: compasEnElCoro(genre, clipStartBar + barIdx),
          voice: trackId,
          absBar: clipStartBar + barIdx,
          barsRestantesEnClip: clipBars - barIdx
        });
        if (rhythmic && rhythmic.degrees && rhythmic.degrees.length > 0) {
          barDegrees = rhythmic.degrees;
          barDurations = rhythmic.durations;
        }
      }
      if (!barDegrees) {
        const notesPerBar = Math.max(2, Math.min(16, Number(window.LEARNED_MELODY_NOTES_PER_BAR) || 4));
        barDegrees = sampler.generatePhrase(melodyModelGenre, barChordSymbol, {
          length: notesPerBar,
          temperature: combinedTemperature
        });
        if (barDegrees && barDegrees.length > 0) {
          const uniformDuration = Math.max(1, Math.floor(STEPS_PER_BAR / barDegrees.length));
          barDurations = barDegrees.map(() => uniformDuration);
          // El floor infra-llenaba el compás (n=3 → 15 steps) → los compases siguientes del clip se
          // ADELANTABAN (deriva). El resto va a la última nota (sostenida) para sumar exacto.
          const uniformResto = STEPS_PER_BAR - uniformDuration * barDegrees.length;
          if (uniformResto > 0) barDurations[barDurations.length - 1] += uniformResto;
        }
      }
      // APOYO Y PASO (2026-08-30, "melodías escalonadas y simples"): hasta aquí los
      // GRADOS y las DURACIONES se han decidido por separado — el modelo elige alturas y
      // un pool de ritmo elige valores, sin que ninguno mire al otro. Esta capa ata las
      // dos cosas como lo hace un músico: la nota del acorde en tiempo fuerte se alarga
      // robándole a la de paso contigua. No añade ni quita notas y la suma del compás no
      // cambia (invariante verificado sobre 182.348 compases del corpus con
      // `npm run eval:apoyo`). Ver src/autocomposer/apoyo-y-paso.js.
      if (barDegrees && barDurations && !esMotivoDeMinimal && typeof window.reescribirRitmoPorApoyoYPaso === 'function') {
        const intensidadApoyo = intensidadApoyoParaGenero(melodyModelGenre);
        if (intensidadApoyo > 0) {
          barDurations = window.reescribirRitmoPorApoyoYPaso(barDegrees, barDurations, {
            pasosPorCompas: STEPS_PER_BAR,
            intensidad: intensidadApoyo,
            // El último compás del clip cierra frase: su nota final se alarga (la
            // respiración que distingue "y sigue" de "y aquí acaba").
            cerrarFrase: barIdx === clipBars - 1,
          });
        }
      }
      // DENTRO DEL TOPE DE SU PAPEL (2026-11-07, F3 retiro 4): la cuerda o el teclado que acompañan con esta frase ligan
      // la nota de paso en vez de que el director de frase la borre después y deje el hueco.
      const ligada = barDegrees && barDurations
        ? window.AcabadoSaneoYRegistro?.ligarLaFraseDentroDelTope?.(clip, barDegrees, barDurations) : null;
      if (ligada) { barDegrees = ligada.grados; barDurations = ligada.duraciones; }
      if (barDegrees && barDegrees.length > 0 && barDurations && barDurations.length === barDegrees.length) {
        barFrases[barIdx] = { degrees: barDegrees.slice(), durations: barDurations.slice() };
        degrees.push(...barDegrees);
        durations.push(...barDurations);
        for (let k = 0; k < barDegrees.length; k += 1) degreeBarIndex.push(barIdx);
      }
    }
    if (degrees.length === 0) { degrees = null; durations = null; }
    if (!degrees || degrees.length === 0 || !durations || durations.length !== degrees.length) {
      return null;
    }

    // Scale-fit + voice-leading + cross-bar continuity.
    const scaleIntervals = resolveGenreScale(genre, ctx?.scaleName);
    const scaleTonic = keyRootMidi;
    const crossBarEnabled = true;
    const memoryScope = `${genre}:${trackId}:${String(ctx?.scaleName || '')}`;
    const memoryKey = `lastPitch:${memoryScope}`;
    const sectionKey = `lastSection:${memoryScope}`;

    // Section transition → reset pitch memory al centerPitch.
    const lastSection = state.melodyMemory[sectionKey];
    if (resetOnTransition && lastSection && lastSection !== sectionName) {
      state.melodyMemory[memoryKey] = sectionCenterPitch;
    }
    state.melodyMemory[sectionKey] = sectionName;

    let prevPitch = null;
    if (crossBarEnabled && typeof state.melodyMemory[memoryKey] === 'number'
        && state.melodyMemory[memoryKey] >= 36 && state.melodyMemory[memoryKey] <= 84) {
      prevPitch = state.melodyMemory[memoryKey];
    }

    const notes = [];
    let cursorStep = 0;
    const createFn = typeof createMidiNote === 'function' ? createMidiNote : null;

    // RANGO del lead (calculado UNA vez, no por nota). El paseo relativo (±7)
    // deriva hacia abajo en frases largas; con un floor de 36 (Do2) la línea se
    // HUNDÍA a un registro grave imposible — por debajo del rango del ney/oud/violín,
    // donde el sampler real no tiene muestra → sonaba roto/sintético ("han fallado
    // los instrumentos"). Ahora el floor se centra en la sección (mín. MIDI 50) y
    // dejamos al menos una octava de margen para que el PLEGADO por octava siga
    // activo (musical, taqsim) en vez del clamp duro que clava notas.
    let pitchCeil = Math.min(84, sectionMaxPitch);
    const desiredFloor = Number.isFinite(sectionCenterPitch) ? (sectionCenterPitch - 9) : (keyRootMidi + 4);
    let pitchFloor = Math.max(50, Math.min(pitchCeil - 12, desiredFloor));
    // JAZZ: el solista es el SAX (tenor) → tesitura cómoda ~G3-D5 (55-74). Antes el techo
    // era 80 (con el arco hasta 84) porque el lead era piano, que arriba no chilla; pero el
    // SAX a 80-84 sonaba FINO/CHILLÓN (sample muy estirado en el extremo agudo, fuera de su
    // registro real) → "suena mal". Bajamos el techo a 74 y mantenemos ~18 semitonos de
    // recorrido (sube y baja sin quedarse plano).
    if (genre === 'jazz') {
      pitchCeil = Math.min(pitchCeil, 74);
      pitchFloor = Math.max(50, Math.min(pitchCeil - 18, pitchFloor));
    }
    // SALSA / LATIN: el solista es la TROMPETA (banco VSCO real ~41-72). Sin plegado la línea
    // subía a 75-84 y cada nota aguda se pitch-shifteaba FUERA del banco → "la trompeta
    // desafina / pierde el hilo". La plegamos a su tesitura real (~55-72): brillante pero
    // dentro de las muestras, sin estirar el sample en el extremo agudo.
    // FLAMENCO: la falseta la toca la GUITARRA, cuyo mástil llega al Do5 (MIDI 72) — el
    // propio flamenco-melody lo dice en su comentario ("el rango real de la guitarra
    // E2-C5") y flamenco-idiom fija REGISTRO_TECHO = 72. Pero nadie lo imponía aquí, que
    // es el único sitio donde manda: medido en un snapshot real, la falseta llegaba a
    // MIDI 79-80, y por encima del mástil el banco estira las muestras y el toque suena
    // fino y raro — el "a veces toca de forma que no suena bien del todo" del oído.
    // El suelo lo deja el general (≥50): las cuerdas graves son del rasgueo, no de la
    // falseta, que canta en el registro medio-agudo.
    if (genre === 'flamenco') {
      pitchCeil = Math.min(pitchCeil, 72);
      pitchFloor = Math.max(50, Math.min(pitchCeil - 17, pitchFloor));
    }
    if (genre === 'salsa' || genre === 'latin') {
      pitchCeil = Math.min(pitchCeil, 72);
      pitchFloor = Math.max(50, Math.min(pitchCeil - 17, pitchFloor));
    }
    // ASIANDUB / INDIAN: el solista es el SITAR. FluidR3 solo trae 8 alturas (52-91,
    // con huecos de 8 st en 64-72 y 76-84), así que escribir el raga arriba estiraba
    // CADA nota ±4 st — el "al sitar también le pasa" del oído. No hay fuente CC0/MIT
    // más densa (verificado 3 veces), pero el banco se densificó a 17 zonas con
    // rubberband (peor hueco 3 st), así que la ventana puede ser holgada: casi dos
    // octavas, que es lo que un raga necesita para respirar.
    if (genre === 'asiandub' || genre === 'indian') {
      pitchCeil = Math.min(pitchCeil, 74);
      pitchFloor = Math.max(52, Math.min(pitchCeil - 18, pitchFloor));
    }
    // SKA / REGGAE: el viento es el TROMBÓN (samples reales MIDI 29-55, registro grave-medio).
    // Si la línea se generara en el registro alto por defecto (~52-72), cada nota se
    // pitch-shiftearía hacia arriba fuera del rango muestreado → fino/chillón. Bajamos la
    // ventana a la tesitura del trombón (~42-58) para que toque muestras reales, no estiradas.
    if (genre === 'ska' || genre === 'reggae') {
      const esTrompetaHorns = typeof window.getGenreTrackInstrument === 'function'
        && /trumpet/.test(String(window.getGenreTrackInstrument(genre, trackId) || ''));
      if (esTrompetaHorns) {
        // TROMPETA (keys, línea de vientos): su banco real vive ~54-84. La ventana
        // del trombón (48-64) la mandaba BAJO el banco → samples estirados hacia
        // abajo = "melodías lentas raras sin sentido" (medido keys en 36-50).
        pitchCeil = Math.min(pitchCeil, 76);
        pitchFloor = Math.max(55, Math.min(pitchCeil - 14, pitchFloor));
      } else {
        pitchCeil = Math.min(pitchCeil, 64);
        pitchFloor = Math.max(48, Math.min(pitchCeil - 10, pitchFloor));
      }
    }
    // ROCK/PUNK/METAL (guitarra distorsionada): ventana de SOLO real ~G3-E5.
    // Antes se empujaba a 60-79/84 "para no intermodular con la rítmica en el
    // saturador compartido" — premisa FALSA: cada nota de guitarra real lleva su
    // PROPIO amp por voz (trigger-one-shot), no comparten saturador. El resultado
    // era un lead clavado en 72-84: chillón y fino ("se va a notas muy agudas",
    // suma al efecto country del sample estirado). Techo 76 (E5, clímax ocasional
    // del plegado) y suelo 55 (G3): registro donde viven los solos de rock reales
    // y donde el banco tiene muestras sin estirar; separación con los power
    // chords del riff (~48-55) garantizada por el suelo.
    // 2026-08-15 — el techo era RESIDENCIA, no clímax. Medido con eval:guitarras: el
    // guitar_lead de rock tenía la MEDIANA en 74 (D5) y el p90 en 79 (G5), o sea que la
    // línea vivía pegada al tope en vez de visitarlo de vez en cuando, que es lo que decía
    // pretender el comentario de abajo. Un solo ahí arriba suena fino, la otra mitad de la
    // queja "las guitarras suenan finas".
    // La causa está en el suelo, no en el techo: `Math.min(pitchCeil - 14, pitchFloor)`
    // dejaba el suelo en 62 y con una ventana de solo 14 semitonos tan alta, cualquier
    // línea que tienda a subir se pega al techo. Ahora el suelo se fuerza a la zona de
    // 52-57 (E3-A3) y el techo baja a 74: ventana de ~22 semitonos que EMPIEZA donde
    // empieza un solo de rock de verdad. El 76 anterior sigue alcanzable como pico por el
    // plegado, pero ya no es donde se vive. Revertir: ceil 76, floor Math.max(55, ...).
    if (genre === 'rock' || genre === 'punk' || genre === 'metal'
        || genre === 'hardrock' || genre === 'grunge') {
      pitchCeil = Math.min(pitchCeil, 74);
      pitchFloor = Math.max(52, Math.min(57, pitchFloor));
    }
    // BLUES: la zona dulce del lead vive aún más abajo (el blues eléctrico ~G3-D5, el grueso
    // en 57-67). Sin techo, el plegado subía frases a 70-79 → sample muy estirado =
    // "aguda, sintética, sin cuerpo". Techo 70 (D5) y suelo 50 (D3): registro con
    // cuerpo del banco y separado del boogie de la rítmica (~41-50).
    if (genre === 'blues') {
      pitchCeil = Math.min(pitchCeil, 70);
      pitchFloor = Math.max(50, Math.min(pitchCeil - 14, pitchFloor));
    }
    // TECHNO (2026-08-15, "más graves, menos agudos"): a diferencia de los bloques de
    // arriba, aquí el techo NO es por tesitura de un banco real —el lead es síntesis y
    // llega donde le pidas— sino por CARÁCTER: el techno de club canta en el medio-grave,
    // y una línea sostenida por encima de C5 deja de sonar a Berlín y empieza a sonar a
    // trance. Por eso va por género y no en LEAD_REGISTER_CEIL: ese mapa es por banco, y
    // el timbre de techno ROTA por canción (lead/pluck/acid/distorted), así que un tope
    // atado al banco cubriría unas canciones sí y otras no. Techo 72 (C5) y suelo 55 (G3):
    // 17 semitonos de recorrido —sube y baja de verdad— y separación holgada con el
    // bass_synth, que vive por debajo de 48. Revertir: borrar el bloque.
    if (genre === 'techno') {
      pitchCeil = Math.min(pitchCeil, 72);
      pitchFloor = Math.max(55, Math.min(pitchCeil - 17, pitchFloor));
    }
    // DRUM AND BASS (2026-08-16, "también suena a tirapichón"): medido, su lead tenía la
    // MEDIANA en 70 (A#4) y el p90 en 79 (G5) — una línea aguda corriendo por encima de
    // todo. En dnb el protagonista es el BAJO y el BREAK; lo de arriba acompaña. Bajar el
    // techo a 72 (C5) y el suelo a 50 (D3) le da diecisiete semitonos en la zona media,
    // que es donde viven los chops y los stabs del género. El sub y el reese siguen por
    // debajo de 48, así que no se estorban. Revertir: borrar el bloque.
    // INDUSTRIAL (2026-08-16, oído: "el industrial stab rompe el género y es muy agudo,
    // tendría que sonar más grave e infernal"). Medido: su `instrument` tocaba con la
    // MEDIANA en 72 (C5) y el p90 en 77 (F5). Un stab de EBM vive dos octavas más abajo —
    // el golpe del EBM belga o alemán es un martillazo en el registro del bajo, no un
    // acento cantarín. Por muy oscuro que sea el timbre, en C5 no hay forma de que suene
    // infernal: lo agudo no se arregla con el filtro, se arregla no escribiendo ahí.
    // Techo 55 (G3) y suelo 33 (A1): 22 semitonos en la zona donde el género pega.
    if (genre === 'industrial') {
      pitchCeil = Math.min(pitchCeil, 55);
      pitchFloor = Math.max(33, Math.min(pitchCeil - 16, pitchFloor));
    }
    // TRANCE (2026-11-02, «muy de tirapichón de fiestas», la misma queja que dnb el 08-16). Medido: lead con la mediana en 74-75 y
    // picos en 83. Canta en el medio, como una voz, no por encima de todo: techo 74 (D5), suelo 55 (G3).
    if (genre === 'trance') {
      pitchCeil = Math.min(pitchCeil, 74);
      pitchFloor = Math.max(55, Math.min(pitchCeil - 17, pitchFloor));
    }
    if (genre === 'drumandbass') {
      pitchCeil = Math.min(pitchCeil, 72);
      pitchFloor = Math.max(50, Math.min(pitchCeil - 17, pitchFloor));
    }

    // ── DUEÑO ÚNICO DEL REGISTRO (2026-08-18) ──────────────────────────────────────
    // Hasta hoy el registro del lead tenía CUATRO dueños que no se hablaban: este
    // bloque por género, el pase de desarrollo motívico (con su suelo cableado a 36),
    // el contorno emocional (que recalculaba su techo como `max(alturas)+5`, relativo
    // al CLIP y no al género — así que siempre podía treparlo) y el idioma de flamenco
    // (con sus constantes propias). Medido en flamenco: el 20% de las notas de la
    // falseta acababan fuera del mástil de la guitarra pese a que tres de esas cuatro
    // capas declaraban el rango correcto.
    //   Aquí manda ESTE bloque, que es el que conoce el género, la sección y el banco.
    // Se publica el resultado para que las demás capas lo CONSULTEN en vez de
    // inventarse el suyo. Quien no lo encuentre sigue funcionando como antes.
    window.__registroDelLead = {
      genero: genre,
      pista: trackId,
      suelo: pitchFloor,
      techo: pitchCeil,
      sello: Date.now(),
    };
    // CLAMP DE REGISTRO POR INSTRUMENTO (lead) — la generalización del fix del violín.
    // Cada banco real tiene una tesitura CANTÁBILE; sostener el lead por encima lo lleva al
    // extremo agudo del sample (estirado = FINO/CHILLÓN) o, si supera el top muestreado,
    // pitch-shift FUERA de rango = desafine. Los bloques por género de arriba (jazz/salsa/
    // ska/rock/blues) cubrían SOLO el género donde se detectó el problema, pero el MISMO
    // instrumento es solista en OTROS géneros sin tope: sax en bossanova/soul, trumpet en
    // reggaeton, cello en cinematic, clarinet en balkan, violín en classical/orchestral/
    // gypsy. Resolver por instrumento lo arregla de raíz en todos. Math.min preserva el
    // tope por género cuando es MÁS estricto (salsa 72 < trumpet 80). Resuelve con
    // getGenreTrackInstrument (incluye el reroll de sessionLeadBank). Topes = registro
    // cantábile real del instrumento, no su extremo físico (un sax/violín a E6 chilla).
    const LEAD_REGISTER_CEIL = {
      violin: 79, fiddle: 79,   // G5: el arco rara vez canta más arriba sin chillar
      cello: 76,                // E5: tenor del cello; el banco muestrea a A5(81) pero ahí es fino
      saxophone: 74, sax: 74,   // D5: tenor; 80-84 = altísimo chillón (misma razón que el bloque jazz)
      trumpet: 80,              // G#5: brillante sin estirar (salsa lo aprieta más, a 72)
      trombone: 67,             // G4: metal grave-medio
      clarinet: 80,             // G#5: evita el altísimo chillón
      // Auditoría 2026-07-02 (idiomatismo): bancos que eran SOLISTAS sin tope — el
      // compositor los subía a sectionMaxPitch (≤84) y el sample se estiraba fino/
      // chillón. Topes = techo del rango MUESTREADO real (manifest), no el físico.
      'transverse-flute': 89,   // muestras 60-96
      oud: 74,                  // muestras 40-76: laúd grave-medio, el solista de arabic
      ney: 84,                  // muestras 52-88: caña aguda sin el extremo estirado
      flute: 91,                // soprano recorder VCSL, muestras 72-96
      // ARPA (07-29, oído: "creo que es el arpa… a veces suena hasta muy altas"). No tenía
      // techo, así que el compositor la subía a sectionMaxPitch (≤84) y el arpa canta ahí
      // con un brillo metálico que en un género para dormir es lo contrario de lo buscado.
      // El banco está muestreado hasta midi 101, o sea que llegaba de verdad: no era
      // estiramiento, era registro. 79 = G5, el agudo cómodo del arpa, donde aún tiene
      // cuerpo. folk-harp a 76: es más pequeña y arriba se queda fina.
      harp: 79,
      'folk-harp': 76,
      kalimba: 73,              // idiófono estrecho, muestras 48-73 (antes 76 = +3 st estirado en el extremo)
      saz: 64,                  // muestras G2-E4 (43-64): laúd turco; sin tope subía a ~84 = +20 st CHIPMUNK metálico (balkan/arabic lo sortean de lead)
      bagpipe: 79,              // chanter G4-G5 (67-79): sin tope el lead pasaba de 79 = caña chillona estirada (celtic marchas)
      'french-horn': 67,        // trompa: canta en F2-F4, no es un metal agudo
      qanun: 88,                // muestras 60-90
      accordion: 76,            // muestras 47-76: fuelle; sin tope el lead subía a ~84 = +8 st chillón (arabic/world/ambient/celtic/afrobeats lo sortean)
      dantranh: 83,             // muestras 47-83
      dizi: 91,                 // Asia 🏯 (11-09): techos = última muestra grabada
      gayageum: 74,
      'saron-pelog': 84,
      gangsa: 98,
      // Guitarra flamenca/clásica: el banco guitar-spanish muestrea E2-C5 (40-72). Sin tope, el
      // lead subía a ~84 (D#5+) y el sample se ESTIRABA fino/metálico ("no suena a guitarra", la
      // traza quienSono lo marcaba "MUY estirado"). Techo en C5 = el registro cantábile de la falseta.
      'guitar-spanish': 72,
      'guitar-classical': 72,
      // Guitarra flamenca FreePats: muestrea G1-C6 casi cromático, pero la zona alta
      // suena demasiado cristalina para falseta y se percibe como piano/campana. El techo
      // E5 (76) no bastaba — el usuario seguía oyendo "piano" en las más agudas: las
      // muestras C5-E5 (72-76) ya son de esa familia cristalina. Techo en C5 (72), igual
      // que guitar-spanish/classical = el registro cantábile real de la falseta (los
      // picados rematan en B4 como mucho).
      'guitar-flamenca': 72,
      // fm-piano REAL: solo 3 muestras raíz (48/60/72). Sin techo, el lead subía a ~84 y la nota
      // usaba la muestra C5 (root 72) estirada hasta +12 st = fino/cristalino/gomoso (mismo bug que
      // el flamenco). Techo en D5 (74) = como mucho +2 st desde C5. Cubre pop/synthwave/ambient/chillout.
      'fm-piano': 74,
      // FALTABAN (2026-07-28, oído: "hay una nota que se sale por arriba y es la que hace
      // pitar todo"). En la traza de quienSono de un tema orquestal salían violin-spic en
      // 88 y viola en 86, sin tope ninguno, mientras su hermano `violin` sí lo tenía en 79.
      // El spiccato es corto y MUY penetrante: en la cima chirría más que el arco largo.
      // La viola canta por debajo del violín (es su papel), así que su techo va más bajo.
      'violin-spic': 79,
      viola: 76,
      // Auditoría 2026-07-29 (bancos con pocas muestras): los dos únicos instrumentos
      // MELÓDICOS del catálogo que podían ser lead y no tenían tope. El techo es el de su
      // muestra más aguda +2, como el resto de la tabla.
      // No hacen falta para sus hermanos de banco: el bucle casa por `includes`, así que
      // `french-horn-swell`, `accordion-with-rel` y `cello-spic` ya heredan de french-horn,
      // accordion y cello. Y los que salían en la lista con estiramientos enormes
      // (pandeireta, darbuka, timpani, los bajos…) son percusión y bajos: nunca reciben
      // una línea de lead, así que este tope no es su red de seguridad.
      ukulele: 74,              // muestras hasta 72 (C5); es un tiple, arriba se queda a nada
      banjo: 76,                // muestras hasta 74 (D5): el lead de country/bluegrass
      // TECLADOS Y CUERDA PULSADA ELÉCTRICA (2026-08-15). Barrido cruzando las paletas de
      // lead, los solistas invitados y el mapa fijo contra estas dos tablas: QUINCE bancos
      // reales podían ser solista y no tenían tope. Se destapó midiendo rock, donde el
      // órgano invitado cantaba con la mediana en 74 y el p90 en 86 (D6) — un Hammond ahí
      // arriba es un pito, y es justo el "no de feria" de la dirección artística.
      // Estos no se ESTIRAN como un banco de pocas muestras (un piano tiene las 88 teclas
      // grabadas), así que el problema no es técnico sino musical: el tope es la tesitura
      // donde el instrumento CANTA, no hasta donde llega. Un solo de órgano de rock vive en
      // el medio; por encima de E5 deja de sonar a instrumento tocado y suena a juguete.
      organ: 76,                // E5: el Hammond del solo de rock/reggae/ska vive en el medio
      rhodes: 79,               // G5: por encima el Rhodes pierde el cuerpo y tintinea
      'piano-acoustic': 81,     // A5: el piano SÍ canta arriba, pero como lead se va fino
      harmonium: 79,            // G5: fuelle indio, registro medio por construcción
      'strings-ensemble': 81,   // A5: sección de cuerda; el extremo agudo es de violín solo
      marimba: 84,              // C6: idiófono grave-medio, hermano bajo del xilófono
      xylophone: 93,            // el agudo ES su registro (muestras 67-108); solo se le corta el extremo
      // Los cinco de abajo ya tenían ventana en el pliegue por banco de refresh-managed-clip-midi
      // pero NO techo aquí, así que el compositor podía escribirles por encima y el pliegue
      // tenía que arreglarlo después. Mismos números en las dos tablas para no contradecirse.
      vibraphone: 88,
      celesta: 93,
      musicbox: 88,
      glass: 89,
      sitar: 74,
      // La guitarra ELÉCTRICA: rock/punk/metal ya llevan tope por género (74), pero el mismo
      // banco es solista en funk, reggae, ska y blues, que no lo tenían. E5 es el clímax de
      // un solo de guitarra; sostenerse por encima es lo que sonaba "fino".
      'guitar-electric': 76,
    };
    const leadInstrument = (typeof window.getGenreTrackInstrument === 'function')
      ? String(window.getGenreTrackInstrument(genre, trackId) || '').toLowerCase()
      : '';
    // La clave más larga que case: folk-harp contiene harp y transverse-flute contiene flute, y con la primera que
    // aparecía el arpa pequeña subía a 79 y la travesera (muestras desde 60) tenía el suelo de la flauta de pico, 72.
    const filaDelBanco = (tabla) => {
      const clave = Object.keys(tabla).filter((bankKey) => leadInstrument.includes(bankKey)).sort((a, b) => b.length - a.length)[0];
      return clave === undefined ? null : tabla[clave];
    };
    const instrumentCeil = filaDelBanco(LEAD_REGISTER_CEIL);
    if (instrumentCeil !== null) {
      pitchCeil = Math.min(pitchCeil, instrumentCeil);
      pitchFloor = Math.max(48, Math.min(pitchCeil - 14, pitchFloor)); // garantiza ~14+ st de recorrido
    }
    // SUELO POR INSTRUMENTO (2026-08-16, oído: "el qanun suena estirado en árabe"). Esta
    // tabla llevaba desde siempre solo TECHOS, y hay bancos cuyo problema es EL OTRO
    // EXTREMO: los que no tienen graves. El qanun empieza en la muestra 70 (verificado en
    // su manifest: 70-90, once ficheros) y entra como solista invitado del lead árabe una
    // de cada cuatro canciones — pero ese lead está escrito para el OUD, que vive en 40-74.
    // Medido: con el qanun de invitado, el 40% de sus notas caían por debajo de 70, o sea
    // pitch-shift hacia abajo de hasta trece semitonos. Eso es "estirado".
    // El dato ya existía —la ventana [70, 88] de la tabla de pliegue— pero el compositor
    // solo leía su techo, así que escribía grave y el pliegue tenía que arreglarlo después
    // (y en esta ruta ni siquiera corre). Mejor no escribirlo mal de entrada.
    // De paso, el comentario de `qanun: 88` decía "muestras 60-90" y es FALSO: son 70-90.
    const LEAD_REGISTER_FLOOR = {
      qanun: 70,        // manifest 70-90
      ney: 71,          // 9 zonas desde 71 (ya documentado en la tabla de pliegue)
      'transverse-flute': 60,   // muestras 60-96
      flute: 72,        // soprano recorder VCSL, muestras 72-96
      glass: 69,
      xylophone: 67,
    };
    const instrumentFloor = filaDelBanco(LEAD_REGISTER_FLOOR);
    if (instrumentFloor !== null) {
      pitchFloor = Math.max(pitchFloor, instrumentFloor);
      // Si el suelo empuja al techo, se sube el techo para conservar recorrido: quedarse
      // sin margen daría una melodía clavada en dos notas, que es peor que el estiramiento.
      pitchCeil = Math.max(pitchCeil, pitchFloor + 12);
    }
    // SUEÑO: techo propio por ENCIMA del del instrumento. Los topes de la tabla son
    // idiomáticos —el ney a C6 está bien en un taqsim árabe, la travesera a F6 en un
    // celta— pero en un género cuyo objetivo es DORMIR cualquier voz por encima de E5
    // pincha. Es el mismo criterio que el cap de brillo (950 Hz) y el techo de agudos del
    // bus: aquí no es cuestión de gusto, es funcional. Knob: window.SUENO_PITCH_CEIL.
    if (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode()) {
      const techoSueno = Number.isFinite(Number(window.SUENO_PITCH_CEIL))
        ? Number(window.SUENO_PITCH_CEIL) : 76;   // E5
      pitchCeil = Math.min(pitchCeil, techoSueno);
      pitchFloor = Math.max(40, Math.min(pitchCeil - 12, pitchFloor)); // deja al menos una octava
    }
    // RESERVA DE REGISTRO POR ROL (claridad vertical / anti-embarre). El lead solista canta
    // arriba; las voces de RELLENO ARMÓNICO (pad/strings/chords/keys) deben sonar MÁS GRAVES
    // para no apilarse con el lead en 60-78 (la congestión de pop/electrónica: lead+pad+arp+
    // chords todos en la misma octava → barro). Bajamos su ventana a registro de
    // acompañamiento (~C3-E4). No toca el lead/solo ni el arp (que sí vive arriba como
    // contrapunto brillante). Opt-out: window.AUTODJ_ROLE_REGISTER_SPREAD = false.
    const roleTrack = trackId.toLowerCase();
    const isLeadRole = /(^lead$|_lead$|guitar_lead|solo|^melody$|instrument)/.test(roleTrack);
    if (window.AUTODJ_ROLE_REGISTER_SPREAD !== false && !isLeadRole
        && /(pad|string|chord|keys|rhodes|organ)/.test(roleTrack)) {
      pitchCeil = Math.min(pitchCeil, 67);                          // E4: techo del acompañamiento
      pitchFloor = Math.max(40, Math.min(pitchCeil - 12, pitchFloor)); // ~E2-E4, bajo el lead
    }
    // ARP/STAB con techo CONDICIONADO a la sección (Fase 4, auditoría 07-23): el arp estaba
    // EXENTO del spread ("vive arriba como contrapunto brillante") → podía chocar con el lead
    // en la misma octava en cualquier sección. Ahora: fuera del clímax se le pone techo bajo el
    // registro del lead (79); en peak/drop vuela libre (el tutti brillante es el gesto de clímax).
    if (!isLeadRole && /(arp|stab)/.test(roleTrack)) {
      const faseArp = (typeof window.getAutoComposerPhaseAtBar === 'function')
        ? (window.getAutoComposerPhaseAtBar(Math.max(0, Math.round(Number(clip && clip.startBar) || 0)))?.key || '')
        : String((window.state || {}).autoComposerMacroPhase || '');
      if (!/^(peak|drop)$/.test(faseArp)) {
        pitchCeil = Math.min(pitchCeil, 79);   // bajo el registro cantante del lead (80+)
      }
    }
    // CANTABILE DE ARCO (idiomatismo nivel 2): la cuerda frotada canta por grados
    // CONJUNTOS — un salto de >6ª entre notas consecutivas suena a azar de n-gram,
    // no a línea con arco. El fold de abajo (window.foldBowedConjunct) pliega la
    // octava del pitch hacia la nota anterior cuando reduce el salto sin salir de
    // la ventana. Solo arcos (los saltos de la 303/synth son diseño, no defecto).
    const bowedLeadCantabile = /(violin|fiddle|cello|viola)/.test(leadInstrument);
    // LA VENTANA NO PARTE EL PASO (2026-11-01, clásica y orquestal SALTARINA). El generador camina por grados dentro de
    // una octava contada desde la tónica y la ventana de escritura mide 14 semitonos: al pasar el borde, el pliegue nota
    // a nota convertía un Mi-Fa en una séptima. La nota que sigue a un grado de la anterior se queda donde cae, con cinco
    // semitonos de holgura: el atril del clip y el techo firme colocan la frase entera después, sin romperla por dentro.
    // El motivo de minimal, igual: un pliegue en mitad de la figura la parte en dos octavas y deja de ser la misma figura.
    const lineaPorGrados = esMotivoDeMinimal || esVozDeJazzPorGrados || (isLeadRole && sampler === window.OrchestralMelodyGenerator && sampler.cantaPorGrados(genre));
    const HOLGURA_DE_LA_LINEA = 5;

    degrees.forEach((degree, index) => {
      const duration = durations[index];
      // SILENCIO explícito del generador (degree null/'rest'): avanza el cursor sin
      // crear nota. El AIRE es parte del idioma — el blues frasea con huecos
      // (call-response); antes el pipeline no tenía concepto de silencio y todos
      // los generadores sonaban a ametralladora continua.
      if (degree === null || degree === undefined || degree === 'rest') {
        cursorStep += duration;
        return;
      }
      // Acorde de ESTE compás (coherencia armónica por-compás). El root y el símbolo
      // siguen la progresión dentro del clip; sin array por-compás caen al global.
      const noteBarIdx = degreeBarIndex.length ? (degreeBarIndex[index] || 0) : 0;
      const noteChordSymbol = barChordSymbols[noteBarIdx] || chordSymbol;
      const noteChordRootMidi = (chordRootMidiPerBar && chordRootMidiPerBar.length)
        ? chordRootMidiPerBar[Math.min(noteBarIdx, chordRootMidiPerBar.length - 1)]
        : ctx?.chordRootMidi;
      const melodicRootMidi = samplerUsesChordRootAsTonic(sampler) && Number.isFinite(Number(noteChordRootMidi))
        ? Number(noteChordRootMidi)
        : keyRootMidi;
      const rawMidi = gradoDiatonicoDesdeAcorde(sampler, degree, noteChordSymbol, noteChordRootMidi, keyRootMidi, scaleIntervals)
        ?? sampler.toMidi(degree, noteChordSymbol, melodicRootMidi);
      // SLIDE 303: el sufijo '~' del AcidSequenceGenerator marca que esta nota ENTRA
      // deslizando desde la anterior. Se captura el pitch previo AHORA (antes de que
      // el voice-leading lo actualice) y se estampa como note.slideFromMidi — el
      // trigger desliza la frecuencia. Solo ruta acid (los demás no emiten '~').
      const entraDeslizando = isAcid && /~$/.test(String(degree));
      const pitchAnteriorParaSlide = prevPitch;
      // EL JAZZ CONSERVA SU CROMATISMO FUERA DE LA PARTE (2026-10-06, revisión de compositores).
      // JazzMelodyGenerator escribe contra el ACORDE (raíz romana + grado del acorde): la b9 del
      // dominante, la aproximación medio tono por debajo, la escala bebop. Este cuantizado a la
      // escala de la TONALIDAD se las borraba todas y el bebop salía dórico. En la parte (cada
      // negra) se sigue cuadrando, por si el cifrado romano no coincide con el acorde que suena;
      // entre partes, que es donde vive la nota de paso, se deja la que escribió el generador.
      const jazzCromaticoEntrePartes = (sampler === window.JazzMelodyGenerator) && (cursorStep % 4) !== 0;
      let pitch = jazzCromaticoEntrePartes ? rawMidi : quantizeToScale(rawMidi, scaleTonic, scaleIntervals);
      if (!isAcid && prevPitch !== null) {
        // CONTORNO emocional (fase 2): sesga la ventana de voice-leading hacia arriba
        // (asombro/alegría/esperanza suben = apertura) o abajo (tristeza/nostalgia caen).
        // contour −1..+1 desplaza ambos límites → la línea TIENDE a la dirección de la
        // emoción sin salirse del registro (el clamp noteCeil/noteFloor de abajo manda).
        const emoContour = (window.EmotionEngine && typeof window.EmotionEngine.getEmotionContourBias === "function")
          ? window.EmotionEngine.getEmotionContourBias() : 0;
        // DISONANCIA/tensión (fase 2): abre o cierra la amplitud de salto permitida. Alta
        // (furia 0.5) → saltos amplios y dramáticos (span ~8); baja (amor 0.1) → conjunto
        // suave (span ~5.6); sin emoción → 7 (comportamiento original).
        const emoDiss = (window.EmotionEngine && typeof window.EmotionEngine.getEmotionDissonance === "function")
          ? window.EmotionEngine.getEmotionDissonance() : null;
        const span = (emoDiss !== null && emoDiss !== undefined) ? (5 + emoDiss * 6) : 7;
        const upLimit = span + emoContour * 4;
        const downLimit = -span + emoContour * 4;
        while (pitch - prevPitch > upLimit) pitch -= 12;
        while (pitch - prevPitch < downLimit) pitch += 12;
      }
      // ARCO DE OCTAVA por clip (jazz): la VENTANA de registro SUBE hacia el centro del
      // clip y BAJA al final → la línea sube y baja en octavas (recorrido amplio del
      // taqsim árabe) en vez de quedarse PLANA en la parte baja. Desplazar la ventana (en
      // vez de la nota) respeta el voice-leading: la línea es suave dentro de cada tramo y
      // salta de octava en los bordes del arco.
      let noteFloor = pitchFloor;
      let noteCeil = pitchCeil;
      if (genre === 'jazz' && clipBars >= 3) {
        const barOfNote = Math.floor(cursorStep / STEPS_PER_BAR);
        const arcLift = Math.sin((barOfNote / Math.max(1, clipBars - 1)) * Math.PI); // 0 extremos, 1 centro
        // Arco moderado para el SAX: +7 máx (antes +12 → re-subía a 84 = chillón). El techo
        // se capa a 76 (D#5) para no salir de la tesitura del sax ni con el arco.
        const lift = arcLift > 0.66 ? 7 : (arcLift > 0.33 ? 4 : 0);
        noteFloor = pitchFloor + lift;
        noteCeil = Math.min(76, pitchCeil + lift);
      }
      // ARCO DE OCTAVA (orquestal): la cuerda NO debe quedarse plana en una sola octava
      // (la causa de "composiciones pobres" en classical/orchestral/cinematic — el
      // generador piensa el contorno en una octava y la ventana lo confinaba ahí). La
      // ventana de registro se DESLIZA hacia arriba en el centro del clip y vuelve abajo
      // en los bordes → un gran arco que sube y baja (épico/cinematográfico), recorriendo
      // ~G3–G5. Mantiene una octava de ancho instantáneo (voice-leading suave) pero usa
      // todo el rango cantábile del violín. newage queda fuera (debe FLOTAR, no trepar).
      // Flag: window.ORCHESTRAL_OCTAVE_ARC = false.
      else if (clipBars >= 3
          && (genre === 'classical' || genre === 'orchestral' || genre === 'cinematic'
            || genre === 'gypsyswing' || genre === 'balkan' || genre === 'balkanbeats')) {
        const barOfNote = Math.floor(cursorStep / STEPS_PER_BAR);
        const arcLift = Math.sin((barOfNote / Math.max(1, clipBars - 1)) * Math.PI); // 0 bordes, 1 centro
        const slide = Math.round(arcLift * 12); // hasta +1 octava en el centro del clip
        noteFloor = pitchFloor + slide;
        noteCeil = Math.min(pitchCeil, pitchFloor + 12 + slide);
      }
      // La primera nota entra en la ventana; la holgura es para lo que sigue (12-26, newage santuario: arrancaba ya sobre el techo, y al subir caía una séptima: 79 80 | 70 72).
      const empiezaLaFrase = sampler === window.OrchestralMelodyGenerator && index === 0 && (pitch > noteCeil || pitch < noteFloor);
      const sigueLaLinea = lineaPorGrados && !empiezaLaFrase && Number.isFinite(prevPitch) && Math.abs(pitch - prevPitch) <= 4
        && pitch >= noteFloor - HOLGURA_DE_LA_LINEA && pitch <= noteCeil + HOLGURA_DE_LA_LINEA;
      // Plegado por octava hasta entrar en rango (caída/subida de octava, típica
      // del taqsim) → la nota sigue siendo DISTINTA y la línea no se clava. El
      // clamp final solo actúa como último recurso.
      if (isAcid) {
        // Acid: NO plegar a la ventana (eso anularía las octavas de la 303); solo un
        // clamp de seguridad amplio para evitar pitches absurdos.
        pitch = clamp(pitch, 36, 84);
      } else if (!sigueLaLinea) {
        while (pitch > noteCeil) pitch -= 12;
        while (pitch < noteFloor) pitch += 12;
        pitch = clamp(pitch, noteFloor, noteCeil);
      }
      if (bowedLeadCantabile && Number.isFinite(prevPitch) && !sigueLaLinea) {
        pitch = window.foldBowedConjunct(pitch, prevPitch, noteFloor, noteCeil);
      }
      // EL ACOMPAÑAMIENTO SE POSA EN EL ACORDE AL ESCRIBIRSE (2026-11-05, F2): en el 1 y el 3, las pistas que no cantan
      // (la contramelodía de cuerdas de soul) llevan nota del acorde de su compás; FuerteEsAcorde la movía después
      // (soul: 314 por canción). La regla es la suya (alturaDelFuerteDeAcompanamiento), con sus exenciones.
      const pasoEnElCompasDeLaNota = cursorStep % STEPS_PER_BAR;
      if ((pasoEnElCompasDeLaNota === 0 || pasoEnElCompasDeLaNota === Math.floor(STEPS_PER_BAR / 2))
          && window.FuerteEsAcorde && typeof window.FuerteEsAcorde.alturaDelFuerteDeAcompanamiento === 'function') {
        pitch = window.FuerteEsAcorde.alturaDelFuerteDeAcompanamiento(trackId, pitch, noteChordRootMidi);
      }
      prevPitch = pitch;
      // VIDILLA: dinámica de velocity para que la melodía RESPIRE en vez de sonar
      // plana/robótica. El rango ANCHO es lo que separa "ejercicio apagado/plano" de
      // "frase con vida": acento FUERTE en el primer tiempo del compás y en la 1ª nota
      // de la frase (pegan), notas FANTASMA suaves en los contratiempos, acento medio
      // en tiempos fuertes interiores, y micro-humanización. Antes el rango era
      // estrechísimo [52-120] con acentos 102/ghosts 80 (spread ~22) → sonaba plano y
      // apagado; ahora spread ~52 (ghosts ~62, acentos ~116). Override por género vía
      // window.MELODY_DYNAMICS_RANGE si hiciera falta afinar.
      // COMPÁS NO BINARIO: los acentos de abajo (cada 4 pasos, contratiempo en los impares)
      // son los de un 4/4, y se aplicaban TAMBIÉN al compás de 12 del flamenco, donde los
      // apoyos están en 0-5-9 (soleá/bulería/alegrías) o 0-2-4-7-10 (siguiriya, amalgama).
      // El resultado era que la falseta PELEABA contra las palmas: el paso 5 —el apoyo
      // principal del compás— salía como nota fantasma (5 % 2 = 1 → velocity 62) y el peso
      // caía en 4, 8 y 12, donde el compás flamenco no apoya. La melodía sonaba "rara, como
      // floja" con un acompañamiento que sí iba a compás, porque `applyFlamencoDrums` sí usa
      // estos acentos. Misma fuente para los dos ahora.
      // Cada género que tiene un compás propio expone SUS apoyos; el que no, se queda con
      // la regla binaria. El árabe los saca de los DUM del iqa activo (maqsum apoya en
      // 0-3-6-8-11-14, baladi en 0-2-6-8-10…), y devuelve null en taqsim, donde la
      // percusión calla y la melodía debe ir libre — que es el carácter del taqsim.
      let acentosDelCompas = null;
      try {
          if ((genre === 'flamenco')
              && typeof window.flamencoEsDoce === 'function' && window.flamencoEsDoce()
              && typeof window.flamencoAcentosDelPalo === 'function') {
            acentosDelCompas = window.flamencoAcentosDelPalo();
          } else if (genre === 'arabic' && typeof window.arabicAcentosDelIqa === 'function') {
            acentosDelCompas = window.arabicAcentosDelIqa();
          } else if (/^balkan/.test(String(genre || '')) && typeof window.balkanAcentosDelAksak === 'function') {
            acentosDelCompas = window.balkanAcentosDelAksak();
          }
        } catch (e) { acentosDelCompas = null; }
        if (!Array.isArray(acentosDelCompas) || !acentosDelCompas.length) acentosDelCompas = null;
      const posEnCompas = cursorStep % STEPS_PER_BAR;
      let velocity;
      if (acentosDelCompas) {
        const esApoyoDelCompas = acentosDelCompas.includes(posEnCompas);
        const esCabezaDeCompas = posEnCompas === acentosDelCompas[0];
        velocity = (index === 0 || esCabezaDeCompas) ? 116
          : (esApoyoDelCompas ? 104 : ((posEnCompas % 2) === 1 ? 62 : 86));
      } else {
        const enTiempoFuerte = (cursorStep % 4) === 0;
        const enContratiempo = (cursorStep % 2) === 1;
        const enDownbeatCompas = posEnCompas === 0; // 1er tiempo del compás = acento principal
        velocity = (index === 0 || enDownbeatCompas) ? 116
          : (enTiempoFuerte ? 104 : (enContratiempo ? 62 : 86));
      }
      velocity += Math.round((tiradaDelSolista('fuerza', pistaDuenaDeLaVentana, clipStartBar, cursorStep) - 0.5) * 16); // ±8 humanización
      velocity = Math.max(40, Math.min(124, velocity));
      // LEGATO ("notas menos cortantes / más melódicas"): las notas sostenidas
      // (>=2 steps) se alargan 1 step y solapan ligeramente la siguiente → línea
      // LIGADA y fluida, no picada. Los ornamentos rápidos (1 step) se dejan
      // crujientes. El cursor avanza solo `duration` (el ritmo no cambia).
      const legatoDur = duration >= 2 ? duration + 1 : duration;
      const notaCreada = createFn
        ? createFn(pitch, cursorStep, legatoDur, velocity)
        : { pitch, startStep: cursorStep, durationSteps: legatoDur, velocity };
      if (entraDeslizando && Number.isFinite(pitchAnteriorParaSlide)
          && pitchAnteriorParaSlide !== pitch && notaCreada && typeof notaCreada === 'object') {
        notaCreada.slideFromMidi = pitchAnteriorParaSlide;
      }
      // EL BEND, QUE ES EL GESTO DEL BLUES Y NO EXISTÍA (2026-08-09). El motor tenía la
      // blue note como GRADO de escala, pero ningún gesto de pitch: lo que en
      // pentatonic-melody está comentado como "sostenida (bend)" es solo una duración
      // larga. Y un blues sin bend es la escala del blues tocada como si fuera un piano.
      //
      // Un bend no es un portamento de entrada (eso ya es slideFromMidi): la nota se ataca
      // en su sitio y SUBE mientras suena, empujada por el dedo. Se marca en `bendUpCents`
      // y lo ejecuta la voz; solo tiene sentido en notas sostenidas, que son las que dan
      // tiempo a doblar la cuerda.
      //
      // Los dos bends canónicos, por grado sobre la tónica:
      //   b3 → +50 cents: la TERCERA NEUTRA, ni menor ni mayor. El sonido del blues.
      //   4  → +100 cents: hacia la b5, la blue note.
      // La b7 se deja fuera a propósito: doblarla un tono entero llega a la tónica y es un
      // gesto de solo de rock, no del fraseo de base.
      if (notaCreada && typeof notaCreada === 'object'
          && /^(blues|funkrock|hardrock)$/.test(String(genre || ''))
          && legatoDur >= 3) {
        const gradoSobreLaTonica = (((Math.round(pitch) - Math.round(keyRootMidi)) % 12) + 12) % 12;
        const centsDelBend = gradoSobreLaTonica === 3 ? 50 : (gradoSobreLaTonica === 5 ? 100 : 0);
        const probabilidadBend = Number.isFinite(Number(window.BLUES_BEND_PROB))
          ? Math.max(0, Math.min(1, Number(window.BLUES_BEND_PROB))) : 0.6;
        // DETERMINISTA POR NOTA, no Math.random. Los clips se regeneran varias veces y con un
        // sorteo por intento cada nota acumula oportunidades hasta marcarse: medido, salían
        // 10 bends de 10 candidatas teniendo la probabilidad al 45%. Con el hash de la
        // posición y la altura, la misma nota decide siempre lo mismo y el 45% es de verdad
        // un 45% — además de hacer reproducible la medición.
        // Con Math.imul: cursorStep y pitch son enteros pequeños y correlacionados, y una
        // mezcla floja los reparte a rachas — medido, 2 bends de 11 candidatas en una pasada
        // y 7 en la siguiente.
        let hashDelBend = (Math.imul(Math.round(cursorStep) + 1, 2654435761)
          ^ Math.imul(Math.round(pitch) + 1, 668265263)) >>> 0;
        hashDelBend = Math.imul(hashDelBend ^ (hashDelBend >>> 15), 1274126177) >>> 0;
        const sorteoBend = ((hashDelBend ^ (hashDelBend >>> 16)) >>> 0) / 4294967296;
        if (centsDelBend && sorteoBend < probabilidadBend) {
          notaCreada.bendUpCents = centsDelBend;
        }
      }
      notes.push(notaCreada);
      cursorStep += duration;
    });

    if (notes.length === 0) return null;

    // Desarrollo MOTÍVICO (no-maqam): cada pocas frases inyecta una versión
    // desarrollada del motivo (secuencia/inversión/retrógrado), cuantizada a la
    // escala, para que la melodía del n-gram EVOLUCIONE en vez de repetirse. El
    // maqam ya lo hace internamente. Flag: window.MOTIF_DEVELOPMENT_ENABLED=false.
    // Acid también se exime: applyMotifDevelopment recalcula los pitches desde deltas y
    // re-cuantiza, lo que borraría las octavas/slides de la 303 en clips cortos.
    // applyMotifDevelopment está DISEÑADO para la ruta n-gram (ver su cabecera). Los
    // generadores procedurales ricos (jazz/pentatónico/pop/electrónico/orquestal, además
    // de maqam/acid) YA traen su propio desarrollo/fraseo; aplicarles el motivo ENCIMA lo
    // tilea CÍCLICAMENTE (dev[i % len]) sobre una célula corta → la melodía se queda
    // "atascada en 4 notas" (repite el mismo trozo). Solo el n-gram (que no desarrolla por
    // sí mismo) lo recibe. El techo de GÉNERO (no el crudo 84) evita que el motivo re-suba.
    const finalNotes = (sampler === window.MelodyNgramSampler)
      ? applyMotifDevelopment(trackId, notes, scaleTonic, scaleIntervals, Math.min(sectionMaxPitch, pitchCeil), `${genre}:${sectionName}:${chordSymbol}`, pitchFloor, `${pistaDuenaDeLaVentana}:${clipStartBar}`)
      : notes;

    // Marcar como procesado este ciclo + persistir ultimo pitch.
    state.syncLeadsSeen.add(duplicateKey);
    state.syncLeadsDueno.set(duplicateKey, pistaDuenaDeLaVentana);
    if (crossBarEnabled) state.melodyMemory[memoryKey] = finalNotes[finalNotes.length - 1].pitch;
    state.stats.melodiesGenerated += 1;

    logMelody(`[LearnedMelody] ${genre}/${chordSymbol} section=${sectionName} track=${trackId} | ${degrees.length} notas → MIDI [${finalNotes.map(n => n.pitch).join(',')}]`);

    return {
      notes: finalNotes,
      meta: {
        chordSymbol,
        genre,
        generator: getSamplerName(sampler),
        sectionName,
        degrees: degrees.slice(),
        durations: durations.slice()
      }
    };
  }

  // Wrap de DrumsPositionalSampler.pickDrummerBasePattern con respeto a flags.
  function generateDrumsForGenre(genre, canonicalPattern) {
    if (!isEnabled()) return canonicalPattern;
    const sampler = window.DrumsPositionalSampler;
    if (!sampler || !sampler.isReady()) return canonicalPattern;
    if (typeof sampler.pickDrummerBasePattern !== 'function') return canonicalPattern;
    const result = sampler.pickDrummerBasePattern(genre, canonicalPattern);
    if (result && result._learned) state.stats.drumsGenerated += 1;
    return result || canonicalPattern;
  }

  // Inyección única de progresiones aprendidas al pool de HarmonyEngine + <select>.
  // Idempotente: múltiples llamadas son no-op tras la primera.
  function enrichChordPool() {
    if (state.chordPoolEnriched) return [];
    if (!isEnabled()) return [];
    const sampler = window.ChordNgramSampler;
    if (!sampler || typeof sampler.injectLearnedProgressions !== 'function') return [];
    const keys = sampler.injectLearnedProgressions();
    state.chordPoolEnriched = true;
    return keys || [];
  }

  function clearMemory() {
    state.melodyMemory = Object.create(null);
    state.syncLeadsSeen.clear();
    state.syncLeadsDueno.clear();
    state.currentSyncTag = null;
  }

  function getStats() {
    return {
      enabled: isEnabled(),
      stats: { ...state.stats },
      memoryKeys: Object.keys(state.melodyMemory).length,
      chordPoolEnriched: state.chordPoolEnriched
    };
  }

  window.SymbolicComposer = {
    get enabled() { return isEnabled(); },
    set enabled(value) { state.enabled = value !== false; },
    beginSyncCycle,
    generateMelodyForClip,
    generateDrumsForGenre,
    enrichChordPool,
    clearMemory,
    getStats
  };

  console.log('[SymbolicComposer] Orquestador cargado');
})();
