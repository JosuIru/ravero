/**
 * EL CÓMPUTO DE LA NAVE. Último paso de la cadena del lead en órbita: ver el comentario de abajo.
 * Cuelga de ElectronicaQuePulsa (sin global nuevo).
 */
(function () {
  'use strict';

  // EL LEAD DE ÓRBITA NO CANTA, COMPUTA (2026-11-02, «no tanta melodía y más sonido de cómputo, máquinas haciendo beeps en la
  // lejanía del espacio, en una nave sin rumbo»). Sustituye al solista allí donde el plan de capas le da la palabra: si la pista
  // calla en la sección, sigue callada. Un ordenador no frasea ni sigue los acordes: cada canción tiene un vocabulario fijo de
  // alturas en cuartas y quintas sobre la tónica, que no choca con ningún modo, y lo emite a ráfagas separadas por mucho silencio.
  const INTERVALOS_DEL_VOCABULARIO = [0, 7, 12, 17, 19, 24, 31];
  const ALTURAS_POR_CANCION = 2;   // 4→2 (2026-11-02, «demasiado canturreo»): con cuatro notas de un acorde abierto ya se oía una tonadilla
  const SUELO_DEL_COMPUTO = 79;
  // Tres formas de hablar: el proceso que tamborilea, el acuse de dos pitidos y el ping suelto que se pierde en el eco.
  const RAFAGAS = [
    { nombre: 'proceso', golpes: [6, 12], separacion: 1, duracion: 1, velocidad: 62 },
    { nombre: 'acuse', golpes: [2, 2], separacion: 2, duracion: 1, velocidad: 74 },
    { nombre: 'ping', golpes: [1, 1], separacion: 1, duracion: 4, velocidad: 84 },
    // El cálculo y la carga (12-08), que recorrían el vocabulario entero a semicorcheas, salieron el 12-26: «es más un arpegio de un
    // órgano eléctrico». Quien habla ahora es orbita-dialogo.js; el lead es la máquina trabajando de fondo mientras nadie dice nada.
  ];
  // La sección decide cuánto trabaja la máquina; la energía de la cara lo matiza, para que warehouse teclee más que amanecer.
  const RAFAGA_POR_FASE = { intro: 0.12, outro: 0.12, groove: 0.2, verse: 0.2, build: 0.25, peak: 0.3, final: 0.3, drop: 0.3, chorus: 0.3 };
  const RAFAGA_POR_DEFECTO = 0.18;

  // Determinista por canción y compás: el mismo clip regenerado dice lo mismo, y la radio y el directo coinciden.
  function dado(cancion, compas, tirada) {
    const mezcla = Math.sin((cancion + 1) * 12.9898 + compas * 78.233 + tirada * 37.719) * 43758.5453;
    return mezcla - Math.floor(mezcla);
  }

  // LA NAVE QUE ORBITA EN QUINTAS Y OCTAVAS (2026-12-26, juez de caras: orbita-portal, 27 % de los saltos eran de quinta u
  // octava y su firma es esa). El vocabulario ya son cuartas y quintas apiladas, pero de un peldaño a otro casi todo eran
  // cuartas y saltos de dos octavas. Con `pitidosQueOrbitan` en la receta la máquina da los mismos pitidos, en los mismos
  // sitios y con las mismas dos alturas por canción: solo cambia A QUÉ distancia queda la siguiente, y el proceso conmuta más.
  const SALTOS_DE_ORBITA = [7, 12];
  const PAREJAS_DE_ORBITA = INTERVALOS_DEL_VOCABULARIO.flatMap((grave) => SALTOS_DE_ORBITA.map((salto) => [grave, grave + salto]))
    .filter(([, aguda]) => INTERVALOS_DEL_VOCABULARIO.includes(aguda));
  const CONMUTA = 0.15;
  const CONMUTA_EN_ORBITA = 0.6;
  const pitidosQueOrbitan = () => (window.getActiveSongRecipe?.() || {}).pitidosQueOrbitan === true;

  function vocabularioDeLaCancion(cancion) {
    const tonica = ((Number((window.state || {}).autoComposerPhraseRoot) || 69) % 12 + 12) % 12;
    const base = SUELO_DEL_COMPUTO + ((tonica - SUELO_DEL_COMPUTO) % 12 + 12) % 12;
    if (pitidosQueOrbitan()) return PAREJAS_DE_ORBITA[Math.floor(dado(cancion, 0, 0) * PAREJAS_DE_ORBITA.length)].map((intervalo) => base + intervalo);
    const disponibles = INTERVALOS_DEL_VOCABULARIO.slice();
    const elegidas = [];
    for (let indice = 0; indice < ALTURAS_POR_CANCION; indice += 1) {
      const posicion = Math.floor(dado(cancion, 0, indice) * disponibles.length);
      elegidas.push(base + disponibles.splice(posicion, 1)[0]);
    }
    return elegidas;
  }

  function faseDelCompas(compas) {
    return String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '').toLowerCase();
  }

  function emitirElCompas(notas, compas, indiceEnClip, cancion, vocabulario, pasos, energia) {
    if (window.OrbitaVacio?.hayDialogo?.(compas)) return;   // mientras hablan, el teclado calla: si no, el oído no sabe a quién seguir
    const probabilidad = (RAFAGA_POR_FASE[faseDelCompas(compas)] ?? RAFAGA_POR_DEFECTO) + (energia - 1);
    if (dado(cancion, compas, 1) >= probabilidad) return;
    const rafaga = RAFAGAS[Math.floor(dado(cancion, compas, 2) * RAFAGAS.length)];
    const [minimo, maximo] = rafaga.golpes;
    const golpes = minimo + Math.floor(dado(cancion, compas, 3) * (maximo - minimo + 1));
    const ultimoInicio = Math.max(0, pasos - golpes * rafaga.separacion);
    const inicio = Math.floor(dado(cancion, compas, 4) * (ultimoInicio + 1));
    // El proceso alterna solo dos alturas, como un registro que conmuta: con cuatro ya se oiría un dibujo melódico.
    const primera = vocabulario[Math.floor(dado(cancion, compas, 5) * vocabulario.length)];
    const segunda = vocabulario[Math.floor(dado(cancion, compas, 6) * vocabulario.length)];
    for (let golpe = 0; golpe < golpes; golpe += 1) {
      const conmuta = rafaga.nombre === 'proceso' && dado(cancion, compas, 10 + golpe) < (pitidosQueOrbitan() ? CONMUTA_EN_ORBITA : CONMUTA);   // el acuse repite tono: dos notas distintas ya son un motivo
      notas.push({
        pitch: conmuta ? segunda : primera,
        startStep: indiceEnClip * pasos + inicio + golpe * rafaga.separacion,
        durationSteps: rafaga.duracion,
        velocity: rafaga.velocidad - Math.round(dado(cancion, compas, 30 + golpe) * 10),
      });
    }
  }

  function computarElLeadDeOrbita(clip) {
    if (!window.isIngravidezOrbitaMode?.()) return;
    if (String(clip.trackId || '').toLowerCase() !== 'lead') return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const estado = window.state || {};
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const pasos = Number(window.STEPS) || 16;
    const compases = Math.max(1, Math.round(Number(clip.durationBars) || 1));
    const inicio = Math.round(Number(clip.startBar) || 0);
    const energia = Number((window.getActiveSongRecipe?.() || {}).energy) || 1;
    const vocabulario = vocabularioDeLaCancion(cancion);
    const notas = [];
    for (let indiceEnClip = 0; indiceEnClip < compases; indiceEnClip += 1) {
      emitirElCompas(notas, inicio + indiceEnClip, indiceEnClip, cancion, vocabulario, pasos, energia);
    }
    midiClip.notes = notas;
    midiClip.__temaDelClub = 'orbita';
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { generator: 'ComputoDeNave', role: 'computo' });
  }

  // EL COLCHÓN SE QUEDA QUIETO (2026-11-02, «varios instrumentos que tocan melodías… oscuro, frío, espacial, vacío»). Medido en warehouse:
  // pad, acordes y cuerdas pasaban por 12-15 alturas en 30 s, y tres voces subiendo y bajando se oyen como melodías aunque sean notas
  // largas. Conservan su ritmo y su oleada, que son la respiración de la nave, pero sobre un pedal: tónica abajo y quinta arriba, sin
  // tercera, que es lo que daría calor o pena. Los acordes solo entran en el pico: el resto del viaje es hueco.
  const PEDAL_POR_PISTA = { pad: 0, strings: 19 };
  const OCTAVA_DEL_PEDAL = 48;
  const INTERVALOS_DEL_PICO = [12, 19];
  const FASES_DE_PICO = /^(peak|final|drop|chorus)$/;

  function dejarQuietoElColchon(clip) {
    if (!window.isIngravidezOrbitaMode?.()) return;
    const pista = String(clip.trackId || '').toLowerCase();
    if (!/^(pad|chords|strings)$/.test(pista)) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const tonica = ((Number((window.state || {}).autoComposerPhraseRoot) || 69) % 12 + 12) % 12;
    const suelo = OCTAVA_DEL_PEDAL + tonica;
    const enElPico = FASES_DE_PICO.test(faseDelCompas(Math.round(Number(clip.startBar) || 0)));
    const inicios = new Set();
    const notas = [];
    for (const original of midiClip.notes) {
      if (pista === 'chords' && !enElPico) continue;
      if (inicios.has(original.startStep)) continue;
      inicios.add(original.startStep);
      const intervalos = pista === 'chords' ? INTERVALOS_DEL_PICO : [PEDAL_POR_PISTA[pista]];
      for (const intervalo of intervalos) notas.push({ ...original, pitch: suelo + intervalo });
    }
    midiClip.notes = notas;
    clip.__compositionTrace = Object.assign({}, clip.__compositionTrace || {}, { generator: 'ColchonQuieto' });
  }

  // EL APAGÓN CALLA TAMBIÉN LAS NOTAS (ver orbita-senal.js): lead y bajo, de una sola vez y al final de la cadena. El colchón sigue
  // (2026-11-02, «muchos cortes»): la nave se queda sin máquinas, no sin aire; con silencio total se oía un fallo, no un suceso.
  function callarElApagon(clip) {
    if (/^(pad|strings)$/.test(String(clip.trackId || '').toLowerCase())) return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const pasos = Number(window.STEPS) || 16;
    const inicio = Math.round(Number(clip.startBar) || 0);
    midiClip.notes = midiClip.notes.filter((golpe) => {
      const compas = inicio + Math.floor(golpe.startStep / pasos);
      return !window.OrbitaVacio?.enApagon?.(compas) && !window.OrbitaVacio?.enSentencia?.(compas);   // en la sentencia solo habla la nodriza
    });
  }

  // EL BAJO CON CUERPO (2026-11-02, «sube el bass, apenas se oye»). El fader ya está a 1: lo que le faltaba era energía. Medido en warehouse:
  // 9 notas por compás de un solo paso, un chasquido que el bombo se come. Cada nota llega hasta la siguiente, con tope, sin perder el ritmo.
  const LIGADO_MAXIMO_DEL_BAJO = 4;
  const REFUERZO_DE_VELOCIDAD_DEL_BAJO = 1.2;
  function darCuerpoAlBajo(clip) {
    if (String(clip.trackId || '').toLowerCase() !== 'bass') return;
    const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    if (!midiClip || !Array.isArray(midiClip.notes) || !midiClip.notes.length) return;
    const ordenadas = midiClip.notes.slice().sort((notaA, notaB) => notaA.startStep - notaB.startStep);
    midiClip.notes = ordenadas.map((golpe, indice) => {
      const siguiente = ordenadas.slice(indice + 1).find((otra) => otra.startStep > golpe.startStep);
      const hueco = siguiente ? siguiente.startStep - golpe.startStep : LIGADO_MAXIMO_DEL_BAJO;
      return {
        ...golpe,
        durationSteps: Math.max(golpe.durationSteps, Math.min(hueco, LIGADO_MAXIMO_DEL_BAJO)),
        velocity: Math.min(127, Math.round(golpe.velocity * REFUERZO_DE_VELOCIDAD_DEL_BAJO)),
      };
    });
  }

  function vaciarLaNave(clip) {
    if (!window.isIngravidezOrbitaMode?.()) return;
    darCuerpoAlBajo(clip);
    computarElLeadDeOrbita(clip);
    dejarQuietoElColchon(clip);
    callarElApagon(clip);
  }

  if (window.ElectronicaQuePulsa) Object.assign(window.ElectronicaQuePulsa, { vaciarLaNave });
})();
