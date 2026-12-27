/**
 * EL MIEDO DE DARK — el grito en el clímax (2026-09-29)
 * ================================================================================================
 * El usuario: "que la dramaturgia de dark sea más dark todavía, que provoque incertidumbre, miedo,
 * terror, oscuridad, angustia". La investigación (Trevor, J. Acoust. Soc. Am. 2023) separa la
 * ANGUSTIA —ritmo que rompe la predicción: está en drum-phase-mask.js, "la angustia de dark"— del
 * TERROR, que es fuerte, denso y ÁSPERO: la "rugosidad", una fluctuación rápida de amplitud que
 * imita el grito humano (las cuerdas de Midsommar).
 *
 * La rugosidad aparece cuando dos frecuencias se separan unos 30-70 Hz y baten entre sí. En el
 * registro del lead (Do5 ≈ 523 Hz) un semitono son ~31 Hz: doblar el lead un semitono ARRIBA hace
 * exactamente ese batido. Se hace en la partitura, sin tocar el grafo de audio: en el clímax y el
 * final de dark, cada nota tenida del lead lleva su sombra una segunda menor por encima, más floja.
 * Solo las tenidas (≥ 2 pasos): un roce de una semicorchea suena a nota equivocada; uno sostenido
 * rasca.
 *
 * Va DESPUÉS de la sección que vuelve (el grito no se memoriza como parte del riff) y es idempotente
 * (las sombras llevan __grito y no se duplican al volver a pasar).
 * Knob: window.MIEDO_DARK_GRITO = false.
 *
 * LA VOZ GRAVE Y LENTA (2026-10-02, el usuario: "el dark no suena a dark… ¿no le habías hecho
 * cambios para que suene más oscuro, tenebroso?"). Lo de arriba y la angustia son gestos sobre un
 * lead que seguía siendo un riff de rave: medido en la radio, 6,5-7 notas por compás de 0,30-0,34 s
 * en midi 53-82, o sea ajetreado y agudo. Lo que amenaza es lo contrario: pocas notas, largas y
 * abajo. Antes del grito, el lead de dark:
 *   · baja una octava (con suelo, para no meterse en el bajo);
 *   · se queda con una nota por tiempo como mucho (la primera de cada tiempo: el contorno del riff
 *     se conserva, se va el relleno);
 *   · y cada nota que queda se sostiene hasta la siguiente (medio compás como tope).
 * Idempotente (las notas llevan __sombria). Vuelta atrás: window.MiedoDeDark.ajustes.vozGrave = false.
 */
(function () {
  'use strict';

  const DURACION_MINIMA = 2;
  const VELOCITY_DE_LA_SOMBRA = 0.75;

  function faseDelCompas(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return '';
    const fase = window.getAutoComposerPhaseAtBar(compas);
    return fase && fase.key ? String(fase.key) : '';
  }

  const ajustes = { vozGrave: true };
  const OCTAVA_ABAJO = 12;
  const SUELO_DE_LA_VOZ = 45;            // La2: por debajo empieza el territorio del pedal del bajo
  const PASOS_ENTRE_NOTAS = 4;           // una nota por tiempo como mucho
  const SALTO_MAXIMO_DE_LA_VOZ = 7;      // una quinta: más allá, la nota cambia de octava para quedarse cerca
  const PASOS_MAXIMOS_DE_NOTA = 8;       // medio compás

  function ensombrecer(midiClip, pasosDelClip, { octavasQueBaja = 1, pasosEntreNotas = PASOS_ENTRE_NOTAS } = {}) {
    if (ajustes.vozGrave === false) return false;
    const propias = midiClip.notes.filter((nota) => nota && !nota.__grito);
    if (!propias.length || propias.every((nota) => nota.__sombria)) return false;
    const ordenadas = propias.slice().sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    const quedan = [];
    for (const nota of ordenadas) {
      const inicioDeNota = Number(nota.startStep) || 0;
      const anterior = quedan[quedan.length - 1];
      if (anterior && inicioDeNota - anterior.startStep < pasosEntreNotas) continue;
      let altura = Math.round(Number(nota.pitch)) - OCTAVA_ABAJO * octavasQueBaja;
      while (octavasQueBaja > 0 && altura < SUELO_DE_LA_VOZ) altura += 12;
      // SIN REBOTES DE OCTAVA (2026-12-12, «¿los fraseos suenan como alegres?»): al plegar contra el suelo, la línea saltaba
      // de octava en cada tiempo (medido: 7ª arriba, tónica abajo, tónica arriba…), y un riff que bota suena a baile. La
      // nota se acerca a la anterior: la voz que amenaza se arrastra, no salta.
      while (octavasQueBaja > 0 && anterior && altura - anterior.pitch > SALTO_MAXIMO_DE_LA_VOZ && altura - 12 >= SUELO_DE_LA_VOZ - 5) altura -= 12;
      while (octavasQueBaja > 0 && anterior && anterior.pitch - altura > SALTO_MAXIMO_DE_LA_VOZ) altura += 12;
      quedan.push({ ...nota, startStep: inicioDeNota, pitch: altura, __sombria: true });
    }
    quedan.forEach((nota, indice) => {
      const siguiente = quedan[indice + 1];
      const hasta = siguiente ? siguiente.startStep : pasosDelClip;
      const sostenida = Math.max(1, Math.min(PASOS_MAXIMOS_DE_NOTA, hasta - nota.startStep));
      nota.durationSteps = Math.max(Number(nota.durationSteps) || 1, sostenida);
      if (siguiente) nota.durationSteps = Math.min(nota.durationSteps, Math.max(1, hasta - nota.startStep));
    });
    midiClip.notes = quedan;
    window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    return true;
  }

  function gritar(clip) {
    if (!clip) return false;
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'dark') return false;
    if (/^(chords|synth_stab)$/.test(String(clip.trackId || '').toLowerCase())) {
      const clipDeAcordes = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      const acordes = window.MiedoDeDark.acordes;   // acordes-de-dark.js: tenidos, huecos y con roce
      return Boolean(acordes && clipDeAcordes && Array.isArray(clipDeAcordes.notes) && clipDeAcordes.notes.length) && acordes.tenebrizar(clipDeAcordes, clip);
    }
    const pistaDelClip = String(clip.trackId || '').toLowerCase();
    if (!/^(lead|melody|instrument|pad)$/.test(pistaDelClip)) return false;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return false;
    // El colchón, zumbido quieto con roce (acordes-de-dark.js); el segundo sinte, la otra célula (frase-tetrica.js).
    if (pistaDelClip === 'pad') return Boolean(window.MiedoDeDark.acordes) && window.MiedoDeDark.acordes.zumbar(clip, midiClip);
    if (pistaDelClip === 'instrument') return Boolean(window.MiedoDeDark.frase) && window.MiedoDeDark.frase.escribir(clip, midiClip, { segundaVoz: true });
    // LA FRASE TÉTRICA (frase-tetrica.js, 12-12, «no me gusta cómo compone»): el solista canta el tema de la canción. Si no
    // puede escribirla (sin escala, o apagada), queda la voz grave y raleada de siempre.
    const frase = window.MiedoDeDark.frase;
    // Una frase YA escrita se respeta (12-13): `escribir` devuelve false porque no hay nada que hacer, y caer a ensombrecer
    // la bajaba una octava y la dejaba en una nota por tiempo (medido en el pico: «8 8 8» a negras, una octava abajo).
    const yaEscrita = Boolean(frase) && midiClip.notes.some((nota) => nota && nota.__tetrica);
    const vozEnsombrecida = (frase && frase.escribir(clip, midiClip)) || yaEscrita || ensombrecer(midiClip, Math.max(1, Math.round(Number(clip.durationBars) || 1)) * (window.STEPS || 16));
    if (window.MIEDO_DARK_GRITO === false) return vozEnsombrecida;
    const pasos = window.STEPS || 16;
    const inicio = Math.round(Number(clip.startBar) || 0);
    const originales = midiClip.notes.filter((nota) => nota && !nota.__grito);
    const sombras = [];
    for (const nota of originales) {
      if ((Number(nota.durationSteps) || 0) < DURACION_MINIMA) continue;
      const compas = inicio + Math.floor((Number(nota.startStep) || 0) / pasos);
      if (!/^(peak|final)$/.test(faseDelCompas(compas))) continue;
      sombras.push({
        ...nota,
        pitch: Math.min(127, Math.round(Number(nota.pitch)) + 1),
        velocity: Math.max(1, Math.round((Number(nota.velocity) || 90) * VELOCITY_DE_LA_SOMBRA)),
        __grito: true,
      });
    }
    midiClip.notes = originales.concat(sombras).sort((a, b) => (Number(a.startStep) || 0) - (Number(b.startStep) || 0));
    if (sombras.length) window.UtilesDeClipMidi?.marcarClipModificado(midiClip);
    return sombras.length > 0;
  }

  // EL VACÍO (2026-12-12, el usuario: «que dé más miedo, más oscura, tétrica, angustiosa»). Medido en tres caras: dark
  // era un muro continuo, el mismo nivel cada cuatro segundos durante todo el minuto. Lo que amenaza necesita silencio
  // alrededor: de vez en cuando TODO se va —batería, bajo, solista, acordes— y queda solo el zumbido del colchón con
  // la campana (la de `taner`, más abajo) y lo que estuviera sonando apagándose. Luego el golpe vuelve sobre el uno. Por canción y por bloque de
  // ocho compases, para que no se pueda predecir: dos de cada tres bloques llevan uno; casi siempre es el
  // último compás del bloque (la vuelta cae en el arranque de la frase), a veces el cuarto (a media frase, sin aviso),
  // y uno de cada tres dura dos compases. Solo en el cuerpo de la canción. Vuelta atrás: ajustes.vacio = false.
  const QUEDAN_EN_EL_VACIO = /^(pad|fx|factory|atmos|texture)/;   // la campana de la partitura también calla: en el vacío tañe la de `taner`
  const COMPASES_DEL_BLOQUE = 8;

  function azarDelBloque(bloque, sal) {
    const patrones = window.StrudelPatterns;
    if (!patrones || typeof patrones.mulberry32 !== 'function' || typeof patrones.hashSeed !== 'function') return 1;
    const cancion = Number((window.state || {}).autoComposerSongCounter) || 0;
    return patrones.mulberry32(patrones.hashSeed('dark-vacio', bloque * 131 + cancion, sal))();
  }

  /** ¿Este compás de la canción es un vacío? */
  function vacio(compas) {
    if (ajustes.vacio === false || !Number.isFinite(compas) || compas < 0) return false;
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'dark') return false;
    if (window.MiedoDeDark.forma && window.MiedoDeDark.forma.gesto(compas)) return true;   // el falso final y la subida que se rompe (forma-de-dark.js)
    if (!/^(groove|build|peak|final)$/.test(faseDelCompas(compas))) return false;
    const bloque = Math.floor(compas / COMPASES_DEL_BLOQUE);
    if (azarDelBloque(bloque, 'toca') >= 0.65) return false;
    const ultimoCompasDelVacio = azarDelBloque(bloque, 'donde') < 0.7 ? COMPASES_DEL_BLOQUE - 1 : COMPASES_DEL_BLOQUE / 2 - 1;
    const compasesDelVacio = azarDelBloque(bloque, 'largo') < 0.33 ? 2 : 1;
    const compasEnElBloque = compas % COMPASES_DEL_BLOQUE;
    return compasEnElBloque <= ultimoCompasDelVacio && compasEnElBloque > ultimoCompasDelVacio - compasesDelVacio;
  }

  /** Para la puerta de las capas (track-step-trigger): false si esta pista calla porque el compás es un vacío. */
  function capaSuena(pista, pasoAbsoluto) {
    const compas = Math.floor(Number(pasoAbsoluto) / (Number(window.STEPS) || 4 * 4));
    const nombre = String(pista || '').toLowerCase();
    if (vacio(compas)) {
      // En el falso final calla también el colchón: solo queda el aire.
      const falsoFinal = window.MiedoDeDark.forma && window.MiedoDeDark.forma.gesto(compas) === 'falso-final';
      return (falsoFinal ? /^(fx|factory|atmos)/ : QUEDAN_EN_EL_VACIO).test(nombre);
    }
    // POCAS MELODÍAS (2026-12-12, el usuario define dark como «techno oscuro de nave»: hipnótico, el bombo manda). En el
    // groove el solista calla la primera mitad de cada bloque de ocho compases —ahí solo ruedan bombo, bajo y el golpe
    // de acordes— y canta su tema en la segunda. En el break, la subida y el pico canta entero.
    if (nombre === 'instrument' && window.MiedoDeDark.director && !window.MiedoDeDark.director.permite('instrument', compas)) return false;   // director-de-dark.js
    if (/^(lead|melody)$/.test(nombre) && String((window.state || {}).autoComposerGenre || '').toLowerCase() === 'dark'
        && faseDelCompas(compas) === 'groove' && compas % COMPASES_DEL_BLOQUE < COMPASES_DEL_BLOQUE / 2) return false;
    return true;
  }

  // LA CAMPANA SOLA EN EL VACÍO (2026-12-12, el usuario: «dale, que la campana toque sola en cada vacío»). La campana
  // fúnebre de la partitura es un bucle que calla uno de cada cuatro compases y toca flojo; en el vacío no puede depender
  // de dónde caiga el bucle. Aquí tañe siempre: un golpe fuerte y grave en el uno, sobre el silencio, y cuando ya se
  // apaga le contesta arriba la amenaza (el tritono o la segunda menor, como en DarkBell, alternando por compás).
  // Se dispara desde el paso del secuenciador (run-sequencer-step.js), con el instrumento de su pista.
  const PASO_DE_LA_AMENAZA = 10;
  const SUELO_DE_LA_CAMPANA = 38;
  const TECHO_DE_LA_CAMPANA = 55;

  function taner(pasoEnElCompas, cuando, pasoAbsoluto) {
    if (typeof window.triggerInstrumentOneShotAt !== 'function') return;
    const pasosPorCompas = Number(window.STEPS) || 4 * 4;
    const paso = Math.round(Number(pasoEnElCompas) || 0);
    if (paso !== 0 && paso !== PASO_DE_LA_AMENAZA) return;
    const compas = Math.floor(Number(pasoAbsoluto) / pasosPorCompas);
    if (!vacio(compas)) return;
    const estado = window.state || {};
    let raiz = Math.round(Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0));
    if (!Number.isFinite(raiz)) return;
    while (raiz > TECHO_DE_LA_CAMPANA) raiz -= 12;
    while (raiz < SUELO_DE_LA_CAMPANA) raiz += 12;
    const instrumentoDeLaCampana = typeof window.getGenreTrackInstrument === 'function' ? String(window.getGenreTrackInstrument('dark', 'strings') || '') : '';
    const segundosPorPaso = typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0 ? Number(window.stepDuration()) : 0.16;
    const esElTanido = paso === 0;
    const altura = esElTanido ? raiz : raiz + 12 + (compas % 2 ? 6 : 1);
    const fuerza = esElTanido ? 1 : 0.7;
    window.triggerInstrumentOneShotAt(altura, cuando, segundosPorPaso * (esElTanido ? 10 : 6), fuerza, {
      stable: true,
      instrumentId: instrumentoDeLaCampana || 'bell',
      trackId: 'strings',
      layerVelocity: fuerza,
    });
  }

  /** El gancho del secuenciador, en cada paso: la campana del vacío y las presencias (presencias-de-dark.js). */
  function alPaso(pasoEnElCompas, cuando, pasoAbsoluto) {
    taner(pasoEnElCompas, cuando, pasoAbsoluto);
    const presencias = window.MiedoDeDark.presencias;
    const esVacio = vacio(Math.floor(Number(pasoAbsoluto) / (Number(window.STEPS) || 4 * 4)));
    const terror = window.MiedoDeDark.terror;   // instrumentos-de-terror.js: órgano, trémolo, caja de música y campana
    if (terror) terror.paso(pasoEnElCompas, cuando, pasoAbsoluto, esVacio);
    const ilusiones = window.MiedoDeDark.ilusiones;   // ilusiones-de-dark.js: escalera sin fin, algo detrás, inhalación, batido, voces
    if (ilusiones) ilusiones.paso(pasoEnElCompas, cuando, pasoAbsoluto, esVacio);
    if (presencias) presencias.paso(pasoEnElCompas, cuando, pasoAbsoluto, esVacio);
  }

  window.MiedoDeDark = { gritar, ajustes, vacio, capaSuena, taner, alPaso, presencias: null, acordes: null, frase: null, terror: null, forma: null, ilusiones: null, director: null };
})();
