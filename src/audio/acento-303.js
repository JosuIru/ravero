/**
 * ACENTO 303 — el acento que abre el filtro y se CARGA, y el slide que no reabre (2026-10-28).
 * ============================================================================
 * Investigación de aparatos (docs/investigacion/aparatos-electronica-2026-10-28/informe.md, manual del Devil Fish,
 * páginas de Robin Whittle y código de Open303): en la TB-303 el acento no es solo «más fuerte».
 *   · Cada nota acentuada barre el filtro con una caída FIJA y corta (~200 ms, el knob Decay no
 *     la toca) y un golpe de apertura extra.
 *   · Ese golpe pasa por un condensador (C13) que NO se descarga del todo entre acentos: varios
 *     acentos seguidos abren cada vez más (el «grito» que crece), y se enfría en ~medio segundo.
 *   · Una nota con slide NO redispara las envolventes: la puerta sigue abierta y solo se mueve la
 *     altura. El filtro se queda donde estaba, no vuelve a hacer «puy».
 * Nuestra voz hacía lo contrario: cada nota, acentuada o no y deslizando o no, repetía el mismo
 * barrido de filtro, y el acento solo subía el volumen. Por eso la 303 sonaba a bips iguales.
 *
 * `barrido()` recibe el barrido que declara el preset y devuelve el de ESTA nota. La carga es por
 * tiempo de audio y se olvida si el tiempo va hacia atrás (otra canción, render offline).
 */
(function () {
  'use strict';

  // Velocidad normalizada a partir de la cual la nota es acento (los generadores escriben 100/127
  // los acentos y 64/127 el resto).
  const UMBRAL_DE_ACENTO = 0.7;
  // Constante de tiempo con la que se enfría la carga del condensador.
  const ENFRIAMIENTO_SEG = 0.35;
  // Lo que suma cada acento a la carga (tope 1): dos o tres acentos seguidos la llenan.
  const CARGA_POR_ACENTO = 0.5;
  // Con la carga llena, el pico del filtro sube hasta un 50 % sobre el del preset.
  const APERTURA_EXTRA_CON_CARGA = 0.5;
  // Las notas sin acento barren menos: la diferencia entre unas y otras es el fraseo del acid.
  const BARRIDO_SIN_ACENTO = 0.8;
  const CAIDA_DEL_ACENTO_SEG = 0.2;
  // EL ACENTO TAMBIÉN SUENA MÁS FUERTE (2026-12-11, el usuario: «comprueba que el acento también suene más fuerte»).
  // Medido con la misma nota alternando suave y acentuada: 30 % más de brillo y 0 dB de diferencia de nivel. El
  // pico de la voz acid (0,26 × velocidad × 0,42) queda siempre por debajo del suelo de 0,12 de trigger-one-shot,
  // así que la velocidad no llegaba al volumen. En el aparato el acento empuja también el amplificador. Se aplica
  // DETRÁS del saturador de la voz: delante, de +3,2 dB pedidos llegaban +0,3…+1,6 (el saturador normaliza).
  const EMPUJE_DEL_ACENTO = 1.45;   // ≈ +3,2 dB sobre la nota sin acento, que se queda donde estaba

  const condensador = { carga: 0, tiempo: -Infinity };

  function cargaEn(tiempo) {
    if (!(tiempo >= condensador.tiempo - 0.05)) {
      condensador.carga = 0;
      condensador.tiempo = tiempo;
      return 0;
    }
    return condensador.carga * Math.exp(-(tiempo - condensador.tiempo) / ENFRIAMIENTO_SEG);
  }

  /**
   * { tiempo, options, targetMidi, velocity (0-1), inicio, pico, caida, abre } → { inicio, pico, caida }.
   * El acento lo dice la nota (`options.acento303`); si no lo trae, la velocidad de CAPA (la de salida lleva el arco).
   * `inicio` y `pico` son los multiplicadores del corte del preset; `abre` (si el preset lo declara)
   * es su tiempo de apertura, y entonces la caída no se toca: es un barrido lento a propósito.
   */
  function barrido({ tiempo, options, targetMidi, velocity, inicio, pico, caida, abre }) {
    const opciones = options || {};
    const velocidad = Number.isFinite(opciones.layerVelocity) ? opciones.layerVelocity : velocity;
    // La nota trae su acento marcado (generarLinea303); la velocity solo decide si no lo trae.
    const esAcento = typeof opciones.acento303 === 'boolean' ? opciones.acento303 : Number(velocidad) >= UMBRAL_DE_ACENTO;
    const deslizando = Number(opciones.slideFromMidi) >= 24 && Number(opciones.slideFromMidi) !== targetMidi;
    const cargaPrevia = cargaEn(tiempo);
    if (deslizando) {
      // La puerta sigue abierta: el filtro se queda en su reposo, sin barrido nuevo.
      condensador.carga = cargaPrevia;
      condensador.tiempo = tiempo;
      return { inicio: 1, pico: 1, caida };
    }
    if (!esAcento) {
      condensador.carga = cargaPrevia;
      condensador.tiempo = tiempo;
      return { inicio, pico: Math.max(1, pico * BARRIDO_SIN_ACENTO), caida };
    }
    const carga = Math.min(1, cargaPrevia + CARGA_POR_ACENTO);
    condensador.carga = carga;
    condensador.tiempo = tiempo;
    return {
      inicio,
      pico: pico * (1 + APERTURA_EXTRA_CON_CARGA * carga),
      caida: Number.isFinite(Number(abre)) ? caida : CAIDA_DEL_ACENTO_SEG,
    };
  }

  // ── LA 303 DE LA CANCIÓN (2026-11-03, «el lead de acid no varía mucho entre canciones… podríamos jugar con el tono, otros
  // sonidos acid»). El riff ya era de cada canción, pero la máquina era SIEMPRE la misma (sierra, corte 850, Q 9,5): la firma por
  // canción de genre-synth-character la movía un 12-25 %, y eso se oye como la misma 303 con un mando algo girado. Seis voces con
  // carácter propio —no un ±20 %—; cada cara tiene su repertorio y cada canción saca una. Solo sobreescriben lo que las distingue.
  const VOCES_DE_LA_303 = {
    clasica: {},                                                                                   // la de siempre: sierra y chillido corto
    cuadrada: { wave1: 'square', wave2: 'square', q: 8, filter: 950 },                           // hueca y nasal
    rota: { drive: 0.62, filter: 1150, q: 11, subGain: 0.1 },                                    // acid techno: saturada, muerde
    'sh-101': { wave2: 'sawtooth', detune: 6, subGain: 0.38, q: 5.5, filter: 780, envAmt: 4, envDecay: 0.32 },   // redonda, con sub
    goma: { sustain: 0.42, release: 0.3, q: 10.5, envAmt: 5, envDecay: 0.55 },                  // el «uaaa» lento
    sincronizada: { sync: { ratio: 1.6 }, q: 6, drive: 0.28, filter: 1000 },                    // formante que gruñe (IDM)
  };
  // Repertorio por cara de acid; los demás géneros que tocan la 303 (goa, psy, techno…) con uno más estrecho: allí es la firma.
  const REPERTORIO_POR_CARA = {
    'acid-house': ['clasica', 'cuadrada', 'goma'], 'jack-track': ['clasica', 'cuadrada', 'sh-101'],
    'deep-acid': ['goma', 'sh-101', 'cuadrada'], 'squelch-hipnotico': ['clasica', 'cuadrada', 'goma'],
    'acido-oscuro': ['rota', 'sh-101', 'sincronizada'], 'hard-acid': ['rota', 'sincronizada'],
    'acid-trance': ['clasica', 'goma', 'cuadrada'], braindance: ['sincronizada', 'cuadrada', 'sh-101', 'goma'],
  };
  const REPERTORIO_FUERA_DE_ACID = ['clasica', 'goma', 'cuadrada', 'sh-101'];
  // Acid techno (12-11, techno:warehouse): la 303 muerde — saturada, clásica o cuadrada; ni goma ni sub redondo.
  const REPERTORIO_DE_TECHNO = ['rota', 'clasica', 'cuadrada'];

  // ── LAS MANOS EN LOS MANDOS (también del reese y del hoover, 11-03: «lleva lo de los mandos al reese y al hoover»). En un tema de acid el productor gira el corte y la resonancia durante minutos: ese movimiento ES
  // la canción. Aquí no lo hacía nadie (desde el 10-24 el filtro de los electrónicos tiene un solo dueño, el barrido de la forma,
  // que mueve todo el bus de música). Un gesto por canción, atado a la frase; la resonancia va al revés que el corte, como cuando
  // se cierra el filtro y se sube la Q para que chille. Multiplica el corte de cada nota de la 303 (trigger-one-shot).
  const GESTOS_DE_LOS_MANDOS = {
    'sube-y-suelta': (compas) => { const avance = (compas % 32) / 31; return 0.55 + 1.15 * avance * avance; },
    ola: (compas) => 0.6 + 1.0 * (0.5 - 0.5 * Math.cos((2 * Math.PI * (compas % 16)) / 16)),
    escalones: (compas) => [0.6, 0.9, 1.25, 1.6][Math.floor(compas / 8) % 4],
    'se-guarda': (compas, fase) => (fase === 'peak' ? 1.6 : (fase === 'break' ? 0.5 : (fase === 'build' ? 0.75 + 0.03 * (compas % 16) : 0.65))),
  };

  function sorteo(texto) {
    let mezcla = 2166136261 >>> 0;
    for (let indice = 0; indice < texto.length; indice += 1) mezcla = Math.imul(mezcla ^ texto.charCodeAt(indice), 16777619) >>> 0;
    mezcla ^= mezcla >>> 15; mezcla = Math.imul(mezcla, 2246822507) >>> 0; mezcla ^= mezcla >>> 13;
    return mezcla >>> 0;
  }
  function laCancion() {
    const estado = window.state || {};
    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    const cara = String((estado.autoComposerSongRecipe || {}).name || '');
    return { genero, cara, cancion: Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0)) };
  }
  const activa = () => window.LA_303_DE_LA_CANCION !== false;

  function vozDeLaCancion() {
    const { genero, cara, cancion } = laCancion();
    const repertorio = (genero === 'acid' && REPERTORIO_POR_CARA[cara]) || (genero === 'techno' ? REPERTORIO_DE_TECHNO : REPERTORIO_FUERA_DE_ACID);
    return repertorio[sorteo(`${genero}|${cara}|${cancion}|voz`) % repertorio.length];
  }
  // Cuánto se gira cada máquina. Los gestos dan el corte en 0,5-1,7; cada preset lo comprime a su rango alrededor de 1. El reese
  // es BAJO: se mueve menos y casi sin resonancia (cerrado y con Q, retumba). El hoover vive de abrirse en las subidas.
  const MANDOS_POR_PRESET = {
    acid: { escala: 1, resonancia: 0.3 },
    reese: { escala: 0.45, resonancia: 0.08 },
    hoover: { escala: 0.6, resonancia: 0.12 },
  };
  // El gesto sale por preset: en una misma canción la 303 y el reese no se mueven a la par (para la 303, como antes).
  function gestoDeLaCancion(preset = 'acid') {
    const { genero, cara, cancion } = laCancion();
    const gestos = Object.keys(GESTOS_DE_LOS_MANDOS);
    return gestos[sorteo(`${genero}|${cara}|${cancion}|mandos${preset === 'acid' ? '' : `|${preset}`}`) % gestos.length];
  }

  /** Multiplicador del nivel de la voz acid, tras su saturador, para ESTA nota: el acento empuja, el resto se queda (trigger-one-shot). */
  function empuje({ options, velocity }) {
    const opciones = options || {};
    const velocidad = Number.isFinite(opciones.layerVelocity) ? opciones.layerVelocity : velocity;
    const esAcento = typeof opciones.acento303 === 'boolean' ? opciones.acento303 : Number(velocidad) >= UMBRAL_DE_ACENTO;
    return esAcento ? EMPUJE_DEL_ACENTO : 1;
  }

  /** La config del preset `acid` con la voz de esta canción encima (get-config). */
  function vozDeLa303(configuracion) {
    if (!activa() || !configuracion) return configuracion;
    const voz = VOCES_DE_LA_303[vozDeLaCancion()] || {};
    const { envAmt, envDecay, ...resto } = voz;
    const salida = { ...configuracion, ...resto };
    if (configuracion.filterEnv && (envAmt || envDecay)) {
      salida.filterEnv = { ...configuracion.filterEnv, ...(envAmt ? { amt: envAmt } : {}), ...(envDecay && !configuracion.filterEnv.abre ? { decay: envDecay } : {}) };
    }
    return salida;
  }

  /** { corte, resonancia } multiplicadores para la nota de `preset` (acid, reese, hoover) que suena en `compas` (trigger-one-shot). */
  function mandos(compas, preset = 'acid') {
    const ajuste = MANDOS_POR_PRESET[preset];
    if (!activa() || !ajuste || !Number.isFinite(compas)) return { corte: 1, resonancia: 1 };
    const fase = String((window.state || {}).autoComposerMacroPhase || '').toLowerCase();
    const giro = GESTOS_DE_LOS_MANDOS[gestoDeLaCancion(preset)](Math.max(0, Math.floor(compas)), fase);
    const corte = 1 + (giro - 1) * ajuste.escala;
    const resonancia = 1 + ajuste.resonancia * (1 - giro) / 0.6;   // al revés que el corte
    return { corte, resonancia: Math.max(1 - ajuste.resonancia * 0.6, Math.min(1 + ajuste.resonancia * 0.85, resonancia)) };
  }

  function diagnostico() {
    return { ...laCancion(), voz: vozDeLaCancion(), gesto: gestoDeLaCancion(), gestoDelReese: gestoDeLaCancion('reese'), gestoDelHoover: gestoDeLaCancion('hoover') };
  }

  window.Acento303 = { barrido, empuje, vozDeLa303, mandos, diagnostico };
})();
