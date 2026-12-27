/**
 * LAS ILUSIONES DE DARK — sonidos que engañan al cerebro (2026-12-13)
 * ============================================================================
 * El usuario: «sonidos, vibraciones que causen inquietud, que engañen al cerebro, provoquen miedo, terror, inquietud,
 * angustia». Lo que había en dark asusta por lo que ES (campana, órgano, latido). Esto asusta por cómo lo PROCESA el
 * oído: cinco trucos de psicoacústica que el cine de terror usa porque el cerebro no consigue resolverlos.
 *
 *   escalera   La escalera sin fin (glissando de Shepard–Risset): seis voces a la octava que suben —o caen— sin parar, y
 *              cada una se desvanece al llegar arriba mientras otra aparece abajo. Se oye subir siempre y nunca llega.
 *              Sube durante la subida; cae sin fondo en el break.
 *   detras     Algo detrás de ti: un susurro de ruido con forma de sílabas que da vueltas alrededor de la cabeza. Cuando
 *              pasa por detrás se oscurece (así sabe el oído que algo está a la espalda). En los vacíos y en el break.
 *   inhalacion La inhalación al revés: la campana tubular grabada, dada la vuelta, que crece hasta el golpe exacto en que
 *              vuelve todo (antes del pico y al acabar cada vacío). Ningún sonido natural crece así hacia un golpe.
 *   batido     El batido que se siente: dos notas graves separadas 6,5 Hz que laten entre sí a ritmo theta. Más vibración
 *              que nota. En los vacíos y en el break.
 *   voces      Voces al revés: trozos del coro grabado dados la vuelta, bajados de tono y filtrados a la banda de la voz.
 *              El cerebro busca palabras donde no las hay. En el break, sueltas, y una en cada vacío.
 *
 * Cada canción lleva TRES de las cinco (baraja recorrida, no sorteo: un gesto en todas las canciones es muletilla, FB
 * 11-17). Todo se genera aquí, sin pistas ni estado de la canción; la inhalación y las voces leen bancos ya cargados (la
 * campana de instrumentos-de-terror.js, el coro que canta en dark) y, si no están, ese truco calla. Sale al máster:
 * el bus de música de dark apenas deja pasar los agudos. Se cuelga de window.MiedoDeDark.ilusiones (sin global nuevo) y
 * se llama por paso desde MiedoDeDark.alPaso. Vuelta atrás: MiedoDeDark.ajustes.ilusiones = false. PENDIENTE DE OÍR.
 */
(function () {
  'use strict';

  const BARAJA_DE_ILUSIONES = [
    ['escalera', 'detras', 'batido'], ['inhalacion', 'voces', 'escalera'], ['batido', 'detras', 'inhalacion'],
    ['escalera', 'voces', 'batido'], ['detras', 'inhalacion', 'voces'],
  ];
  const PASOS_POR_COMPAS = Number(window.STEPS) || 4 * 4;

  // La escalera sin fin
  const VOCES_DE_LA_ESCALERA = 6;
  const OCTAVAS_DE_LA_ESCALERA = 6;
  const HERCIOS_DEL_SUELO_DE_LA_ESCALERA = 55;
  const SEGUNDOS_POR_OCTAVA = 3.5;
  const ANCHO_DE_LA_CAMPANA_DE_LA_ESCALERA = 0.17;   // en fracción del recorrido: lo que dura audible cada voz
  const NIVEL_DE_LA_ESCALERA = 0.16;
  // Algo detrás de ti
  const SEGUNDOS_POR_VUELTA = 7;
  const NIVEL_DEL_SUSURRO = 2;   // 12-13: con dos formantes de Q 4 en vez de una banda ancha, el mismo susurro perdía ~10 dB
  // El batido
  const HERCIOS_DEL_BATIDO = 6.5;
  const NIVEL_DEL_BATIDO = 0.16;
  // La inhalación y las voces
  const NIVEL_DE_LA_INHALACION = 0.55;
  const NIVEL_DE_LAS_VOCES = 0.8;

  const cadenaPorContexto = new WeakMap();
  // El director de dark (director-de-dark.js) decide quién habla en cada compás; sin él, cada capa decide sola.
  const dirige = (capa, compas) => !(window.MiedoDeDark && window.MiedoDeDark.director) || window.MiedoDeDark.director.permite(capa, compas);
  const alRevesPorBuffer = new WeakMap();

  function faseDelCompas(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function' || compas < 0) return '';
    const fase = window.getAutoComposerPhaseAtBar(compas);
    return fase && fase.key ? String(fase.key) : '';
  }

  /** La sección del compás: { fase, posicion, largo } (la cuenta la hace forma-de-dark.js). */
  function sitioEnLaSeccion(compas) {
    const forma = window.MiedoDeDark && window.MiedoDeDark.forma;
    return forma && typeof forma.sitioEnLaSeccion === 'function' ? forma.sitioEnLaSeccion(compas) : { fase: faseDelCompas(compas), posicion: 0, largo: 1 };
  }

  function semillaDeLaCancion() {
    const estado = window.state || {};
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const cara = String((estado.autoComposerSongRecipe || {}).name || '');
    let mezcla = 2166136261 >>> 0;
    for (const letra of cara) mezcla = Math.imul(mezcla ^ letra.charCodeAt(0), 16777619) >>> 0;
    return { cancion, mezcla };
  }

  function ilusionesDeLaCancion() {
    const { cancion, mezcla } = semillaDeLaCancion();
    return BARAJA_DE_ILUSIONES[(cancion + (mezcla % BARAJA_DE_ILUSIONES.length)) % BARAJA_DE_ILUSIONES.length];
  }

  /** Un dado determinista por canción, compás y uso: la misma canción, los mismos sustos. */
  function dado(compas, sal) {
    const { cancion, mezcla } = semillaDeLaCancion();
    let valor = (mezcla ^ Math.imul(cancion + 1, 2654435761) ^ Math.imul(compas + 7, 40503) ^ Math.imul(sal + 3, 69069)) >>> 0;
    valor ^= valor >>> 15; valor = Math.imul(valor, 2246822507) >>> 0; valor ^= valor >>> 13;
    return (valor >>> 0) / 4294967296;
  }

  function tonicaEnHercios(sueloHz) {
    const estado = window.state || {};
    const tonica = Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0);
    if (!Number.isFinite(tonica)) return null;
    let hercios = 440 * Math.pow(2, (tonica - 69) / 12);
    while (hercios < sueloHz) hercios *= 2;
    while (hercios >= sueloHz * 2) hercios /= 2;
    return hercios;
  }

  function cadenaDelContexto(contexto) {
    let cadena = cadenaPorContexto.get(contexto);
    if (cadena) return cadena;
    const salida = contexto.createGain();
    salida.connect(typeof window.busDelContexto === 'function'
      ? window.busDelContexto(contexto, window.masterBus, window.musicBus) : (window.masterBus || contexto.destination));
    const muestras = Math.floor(contexto.sampleRate * 2);
    const ruido = contexto.createBuffer(1, muestras, contexto.sampleRate);
    const datos = ruido.getChannelData(0);
    let semilla = 20261213;
    for (let indice = 0; indice < muestras; indice += 1) {
      semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0;
      datos[indice] = semilla / 2147483648 - 1;
    }
    cadena = { salida, ruido };
    cadenaPorContexto.set(contexto, cadena);
    return cadena;
  }

  function alReves(contexto, buffer) {
    let invertido = alRevesPorBuffer.get(buffer);
    if (invertido) return invertido;
    invertido = contexto.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
      const origen = buffer.getChannelData(canal);
      const destino = invertido.getChannelData(canal);
      for (let indice = 0, ultimo = origen.length - 1; indice <= ultimo; indice += 1) destino[indice] = origen[ultimo - indice];
    }
    alRevesPorBuffer.set(buffer, invertido);
    return invertido;
  }

  function bufferDelBanco(banco, cerca) {
    const zonas = typeof window.getCachedBankSampleMap === 'function' ? window.getCachedBankSampleMap(banco) : null;
    if (!Array.isArray(zonas) || !zonas.length) return null;
    const conBuffer = zonas.map((zona) => ({ zona, buffer: zona.buffer || (Array.isArray(zona.layers) && zona.layers[0] && zona.layers[0].buffer) || null }))
      .filter((candidata) => candidata.buffer && candidata.buffer.duration > 0.5);
    if (!conBuffer.length) return null;
    return conBuffer[Math.floor(cerca * conBuffer.length) % conBuffer.length].buffer;
  }

  /** Una curva de N puntos para setValueCurveAtTime. */
  function curva(puntos, funcion) {
    return Float32Array.from({ length: puntos }, (_, indice) => funcion(indice / (puntos - 1)));
  }

  // ── la escalera sin fin ─────────────────────────────────────────────────────────────────────────────────────────
  function escaleraSinFin(contexto, cadena, cuando, segundos, sube) {
    const recorrido = OCTAVAS_DE_LA_ESCALERA * SEGUNDOS_POR_OCTAVA;
    const separacion = recorrido / VOCES_DE_LA_ESCALERA;
    const hasta = cuando + segundos;
    const conjunto = contexto.createGain();
    conjunto.gain.setValueAtTime(0, cuando);
    conjunto.gain.linearRampToValueAtTime(NIVEL_DE_LA_ESCALERA, cuando + Math.min(1.5, segundos / 4));
    conjunto.gain.setValueAtTime(NIVEL_DE_LA_ESCALERA, Math.max(cuando + 0.1, hasta - 0.8));
    conjunto.gain.linearRampToValueAtTime(0, hasta);
    conjunto.connect(cadena.salida);
    const frecuenciaEn = (avance) => HERCIOS_DEL_SUELO_DE_LA_ESCALERA * Math.pow(2, OCTAVAS_DE_LA_ESCALERA * (sube ? avance : 1 - avance));
    const campana = (avance) => Math.exp(-((avance - 0.5) ** 2) / (2 * ANCHO_DE_LA_CAMPANA_DE_LA_ESCALERA ** 2));
    // Las voces que ya iban por la mitad al empezar arrancan donde les toca: la escalera suena llena desde el primer segundo.
    for (let arranque = cuando - recorrido + separacion; arranque < hasta; arranque += separacion) {
      const desde = Math.max(arranque, cuando);
      const fin = Math.min(arranque + recorrido, hasta);
      if (fin - desde < 0.05) continue;
      const avanceInicial = (desde - arranque) / recorrido;
      const avanceFinal = (fin - arranque) / recorrido;
      const voz = contexto.createOscillator();
      voz.type = 'triangle';
      voz.frequency.setValueAtTime(frecuenciaEn(avanceInicial), desde);
      voz.frequency.exponentialRampToValueAtTime(frecuenciaEn(avanceFinal), fin);
      const nivel = contexto.createGain();
      nivel.gain.setValueCurveAtTime(curva(64, (fraccion) => campana(avanceInicial + (avanceFinal - avanceInicial) * fraccion)), desde, fin - desde);
      voz.connect(nivel).connect(conjunto);
      voz.start(desde);
      voz.stop(fin + 0.02);
    }
  }

  // ── algo detrás de ti ───────────────────────────────────────────────────────────────────────────────────────────
  function algoDetras(contexto, cadena, cuando, segundos, compas) {
    const fuente = contexto.createBufferSource();
    fuente.buffer = cadena.ruido;
    fuente.loop = true;
    // Las sílabas (12-13, «parece un perro olfateando»: eran golpes de ruido de 90-280 ms por un filtro fijo, un hocico).
    // Una voz que susurra va despacio y cada sílaba tiene su vocal: dos resonancias (formantes) que saltan de una vocal a
    // otra con cada sílaba, sílabas de 250-550 ms con entrada y salida suaves, y alguna pausa como para respirar.
    const VOCALES_SUSURRADAS = [[700, 1200], [400, 2000], [300, 2300], [450, 850], [350, 700]];   // a, e, i, o, u
    const boca = contexto.createGain();
    const formantes = [contexto.createBiquadFilter(), contexto.createBiquadFilter()];
    formantes.forEach((formante, cual) => {
      formante.type = 'bandpass'; formante.Q.value = 4;
      const peso = contexto.createGain(); peso.gain.value = cual === 0 ? 1 : 0.6;
      fuente.connect(formante).connect(peso).connect(boca);
    });
    const silabas = contexto.createGain();
    silabas.gain.setValueAtTime(0, cuando);
    let instante = cuando;
    let indice = 0;
    while (instante < cuando + segundos - 0.4) {
      const largo = 0.25 + dado(compas, 100 + indice) * 0.3;
      const callaAqui = dado(compas, 200 + indice) < 0.2;
      const vocal = VOCALES_SUSURRADAS[Math.floor(dado(compas, 500 + indice) * VOCALES_SUSURRADAS.length)];
      formantes.forEach((formante, cual) => formante.frequency.setTargetAtTime(vocal[cual], instante, 0.03));
      if (!callaAqui) {
        silabas.gain.setTargetAtTime(0.5 + dado(compas, 300 + indice) * 0.5, instante, 0.06);
        silabas.gain.setTargetAtTime(0, instante + largo * 0.7, 0.08);
      }
      instante += largo + 0.05 + dado(compas, 400 + indice) * 0.1;
      indice += 1;
    }
    silabas.gain.setTargetAtTime(0, cuando + segundos - 0.4, 0.12);
    // Da vueltas: el paneo sigue un círculo y el filtro de distancia se cierra cuando pasa por detrás.
    const vueltas = segundos / SEGUNDOS_POR_VUELTA;
    const empieza = dado(compas, 1);
    const angulo = (fraccion) => 2 * Math.PI * (empieza + vueltas * fraccion);
    const paneo = contexto.createStereoPanner();
    paneo.pan.setValueCurveAtTime(curva(128, (fraccion) => Math.sin(angulo(fraccion)) * 0.9), cuando, segundos);
    const distancia = contexto.createBiquadFilter();
    distancia.type = 'lowpass';
    distancia.frequency.setValueCurveAtTime(curva(128, (fraccion) => 1100 + 2900 * (0.5 + 0.5 * Math.cos(angulo(fraccion)))), cuando, segundos);
    const nivel = contexto.createGain();
    nivel.gain.value = NIVEL_DEL_SUSURRO;
    boca.connect(silabas).connect(distancia).connect(paneo).connect(nivel).connect(cadena.salida);
    fuente.start(cuando);
    fuente.stop(cuando + segundos + 0.1);
  }

  // ── la inhalación al revés ──────────────────────────────────────────────────────────────────────────────────────
  function inhalacion(contexto, cadena, hasta, segundos, compas) {
    const campana = bufferDelBanco('tubular-bells', dado(compas, 5));
    let fuente;
    let duracion;
    if (campana) {
      const invertida = alReves(contexto, campana);
      duracion = Math.min(segundos, invertida.duration);
      fuente = contexto.createBufferSource();
      fuente.buffer = invertida;
      fuente.start(hasta - duracion, invertida.duration - duracion);
    } else {
      // Sin la campana cargada, un platillo al revés: ruido que crece de golpe hacia el final.
      duracion = segundos;
      fuente = contexto.createBufferSource();
      fuente.buffer = cadena.ruido;
      fuente.loop = true;
      fuente.start(hasta - duracion);
    }
    fuente.stop(hasta + 0.02);
    const sinGraves = contexto.createBiquadFilter();
    sinGraves.type = 'highpass'; sinGraves.frequency.value = campana ? 250 : 2500;
    const crece = contexto.createGain();
    crece.gain.setValueAtTime(0.0001, hasta - duracion);
    crece.gain.exponentialRampToValueAtTime(NIVEL_DE_LA_INHALACION, hasta - 0.01);
    crece.gain.linearRampToValueAtTime(0, hasta);
    fuente.connect(sinGraves).connect(crece).connect(cadena.salida);
  }

  // ── el batido ───────────────────────────────────────────────────────────────────────────────────────────────────
  function batido(contexto, cadena, cuando, segundos) {
    const grave = tonicaEnHercios(98);
    if (!grave) return;
    const nivel = contexto.createGain();
    nivel.gain.setValueAtTime(0, cuando);
    nivel.gain.linearRampToValueAtTime(NIVEL_DEL_BATIDO, cuando + Math.min(1.5, segundos / 3));
    nivel.gain.setValueAtTime(NIVEL_DEL_BATIDO, Math.max(cuando + 0.1, cuando + segundos - 1));
    nivel.gain.linearRampToValueAtTime(0, cuando + segundos);
    nivel.connect(cadena.salida);
    for (const hercios of [grave, grave + HERCIOS_DEL_BATIDO]) {
      const voz = contexto.createOscillator();
      voz.type = 'sine';
      voz.frequency.value = hercios;
      voz.connect(nivel);
      voz.start(cuando);
      voz.stop(cuando + segundos + 0.05);
    }
  }

  // ── las voces al revés ──────────────────────────────────────────────────────────────────────────────────────────
  function vozAlReves(contexto, cadena, cuando, compas, sal) {
    const coro = bufferDelBanco('coro', dado(compas, sal));
    if (!coro) return;
    const invertido = alReves(contexto, coro);
    const largo = 0.7 + dado(compas, sal + 1) * 0.7;
    // Del cuerpo de la grabación, no de sus bordes: al revés, el principio es la cola apagada del coro (medido: casi muda).
    const desde = invertido.duration * 0.2 + dado(compas, sal + 2) * Math.max(0, invertido.duration * 0.6 - largo);
    const fuente = contexto.createBufferSource();
    fuente.buffer = invertido;
    fuente.playbackRate.value = Math.pow(2, -(3 + Math.floor(dado(compas, sal + 3) * 5)) / 12);
    const voz = contexto.createBiquadFilter();
    voz.type = 'peaking'; voz.frequency.value = 900; voz.Q.value = 0.7; voz.gain.value = 6;   // realza la voz sin quitarle las vocales graves
    const envolvente = contexto.createGain();
    const suena = largo / fuente.playbackRate.value;
    envolvente.gain.setValueAtTime(0, cuando);
    envolvente.gain.linearRampToValueAtTime(NIVEL_DE_LAS_VOCES, cuando + 0.08);
    envolvente.gain.setValueAtTime(NIVEL_DE_LAS_VOCES, cuando + suena - 0.15);
    envolvente.gain.linearRampToValueAtTime(0, cuando + suena);
    const paneo = contexto.createStereoPanner();
    paneo.pan.value = (dado(compas, sal + 4) - 0.5) * 1.6;
    fuente.connect(voz).connect(envolvente).connect(paneo).connect(cadena.salida);
    fuente.start(cuando, desde);
    fuente.stop(cuando + suena + 0.05);
  }

  /**
   * Llamado en cada paso del secuenciador (MiedoDeDark.alPaso). `esVacio`: el compás es un vacío de dark. `soloEstas` (para
   * probarlas de una en una): la lista de ilusiones en vez de la de la canción.
   */
  function paso(pasoEnElCompas, cuando, pasoAbsoluto, esVacio, soloEstas) {
    const ajustes = window.MiedoDeDark ? window.MiedoDeDark.ajustes : {};
    const contexto = window.audioCtx;
    if (ajustes.ilusiones === false || !contexto || !Number.isFinite(Number(cuando)) || !Number.isFinite(Number(pasoAbsoluto))) return;
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'dark') return;
    const pasoDelCompas = ((Math.round(Number(pasoEnElCompas) || 0) % PASOS_POR_COMPAS) + PASOS_POR_COMPAS) % PASOS_POR_COMPAS;
    const compas = Math.floor(Number(pasoAbsoluto) / PASOS_POR_COMPAS);
    const lleva = Array.isArray(soloEstas) ? soloEstas : ilusionesDeLaCancion();
    const segundosPorPaso = typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0 ? Number(window.stepDuration()) : 0.115;
    const segundosDelCompas = segundosPorPaso * PASOS_POR_COMPAS;
    const sitio = sitioEnLaSeccion(compas);
    const cadena = cadenaDelContexto(contexto);
    try {
      // Las voces al revés también a media pasada del compás: en el break, sueltas; en el vacío, una.
      if (lleva.includes('voces') && (pasoDelCompas === 6 || pasoDelCompas === 10) && dirige('voces', compas)) {
        const enElBreak = sitio.fase === 'break' && dado(compas, pasoDelCompas) < 0.3;
        const enElVacio = esVacio && pasoDelCompas === 6;
        if (enElBreak || enElVacio) vozAlReves(contexto, cadena, cuando, compas, 10 + pasoDelCompas);
      }
      if (pasoDelCompas !== 0) return;
      const primeroDeLaSeccion = sitio.posicion === 0;
      const segundosDeLaSeccion = Math.min(40, sitio.largo * segundosDelCompas);
      // La escalera: la subida entera, o el bloque de ocho del break que el director le dé.
      const empiezaUnBloqueDelBreak = sitio.fase === 'break' && sitio.posicion % 8 === 0;
      if (lleva.includes('escalera') && dirige('escalera', compas) && ((sitio.fase === 'build' && primeroDeLaSeccion) || empiezaUnBloqueDelBreak)) {
        const segundosDeLaEscalera = sitio.fase === 'build' ? segundosDeLaSeccion : Math.min(8, sitio.largo - sitio.posicion) * segundosDelCompas;
        escaleraSinFin(contexto, cadena, cuando, segundosDeLaEscalera, sitio.fase === 'build');
      }
      if (lleva.includes('batido') && dirige('batido', compas)) {
        if (sitio.fase === 'break' && primeroDeLaSeccion) batido(contexto, cadena, cuando, segundosDeLaSeccion);
        else if (esVacio && sitio.fase !== 'break') batido(contexto, cadena, cuando, segundosDelCompas);
      }
      if (lleva.includes('detras') && dirige('detras', compas)) {
        if (sitio.fase === 'break' && sitio.posicion % 8 === 0) algoDetras(contexto, cadena, cuando, Math.min(4, sitio.largo - sitio.posicion) * segundosDelCompas, compas);
        else if (esVacio && sitio.fase !== 'break') algoDetras(contexto, cadena, cuando, segundosDelCompas, compas);
      }
      if (lleva.includes('inhalacion')) {
        const vacio = window.MiedoDeDark && window.MiedoDeDark.vacio;
        const vuelveElGolpe = esVacio && !(vacio && vacio(compas + 1));
        const llegaElPico = sitio.fase === 'build' && sitio.posicion === sitio.largo - 1;
        if (vuelveElGolpe || llegaElPico) inhalacion(contexto, cadena, cuando + segundosDelCompas, segundosDelCompas, compas);
      }
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'ilusiones de dark');
    }
  }

  if (window.MiedoDeDark) window.MiedoDeDark.ilusiones = { paso, ilusionesDeLaCancion, ilusiones: ['escalera', 'detras', 'inhalacion', 'batido', 'voces'] };
})();
