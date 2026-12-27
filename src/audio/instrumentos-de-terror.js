/**
 * LOS INSTRUMENTOS DEL TERROR — órgano de iglesia, cuerdas en trémolo, caja de música y campana (2026-12-13)
 * ============================================================================
 * El usuario, con dark ya convertido en techno oscuro de nave: «sigue sin parecerme oscura, terror, película de
 * miedo». Lo que llevaba eran sintes y gestos; el miedo de cine se reconoce por TIMBRES, y Ravero los tenía grabados
 * sin usar en dark. Cuatro, cada uno en su sitio de la canción, tocando sobre la escala de la cara:
 *
 *   · EL ÓRGANO DE IGLESIA (banco pipe-organ). Abre cada bloque de ocho compases del pico y del final con un acorde
 *     enorme —tónica grave, quinta, octava y la segunda menor rozando arriba— que aguanta dos compases. En el break
 *     sostiene el pedal grave. Es el timbre gótico por excelencia.
 *   · LAS CUERDAS EN TRÉMOLO (banco violin-trem). En la subida, un racimo agudo —tónica, segunda menor y tritono— que
 *     entra bajo y crece compás a compás: el suspense. En cada vacío, una sola nota temblando arriba. Y en el groove,
 *     el último compás de cada bloque de ocho: el aviso de que algo viene.
 *   · LA CAJA DE MÚSICA (musicbox). En el break, la intro y el final toca el tema de la canción (el motivo de
 *     frase-tetrica.js) arriba, despacio y un poco desafinada: la nana que no debería sonar ahí.
 *   · LA CAMPANA TUBULAR (tubular-bells). Tañe en cada vacío y al entrar el break y el pico: campana de verdad.
 *
 * Reproducción propia (como el coro): lee las muestras del banco cargado, las afina a la nota y las saca a la mezcla
 * general con una sala sencilla, sin tocar ninguna pista ni el estado de la canción. Cada canción lleva uno o dos de los
 * cuatro (BARAJA_DE_INSTRUMENTOS), no todos. Si un banco no ha cargado, ese
 * instrumento calla y se vuelve a pedir. Se cuelga de window.MiedoDeDark.terror (sin global nuevo) y se llama por paso
 * desde MiedoDeDark.alPaso. Vuelta atrás: MiedoDeDark.ajustes.instrumentosDeTerror = false. PENDIENTE DE OÍR.
 */
(function () {
  'use strict';

  const BANCOS = { organo: 'pipe-organ', tremolo: 'violin-trem', caja: 'musicbox', campana: 'tubular-bells' };
  // Medido: con 0,9 y 0,75 el órgano y el trémolo no asomaban sobre la mezcla de dark (el máster la aplasta); la caja, sí.
  const NIVELES = { organo: 2.4, pedal: 1.2, tremolo: 3, caja: 0.9, campana: 1.6 };
  const PASOS_POR_COMPAS = Number(window.STEPS) || 4 * 4;
  const COMPASES_DEL_BLOQUE = 8;
  const COMPASES_QUE_SE_MIRAN = 32;
  const CENTS_DE_LA_CAJA_DESAFINADA = -18;
  const ENVIO_A_LA_SALA = 0.35;

  const cadenaPorContexto = new WeakMap();
  // El director de dark (director-de-dark.js) decide quién habla en cada compás; sin él, cada capa decide sola.
  const dirige = (capa, compas) => !(window.MiedoDeDark && window.MiedoDeDark.director) || window.MiedoDeDark.director.permite(capa, compas);

  // UNO O DOS POR CANCIÓN (2026-12-13, el usuario, tras «¿qué opinas de dark?»: «sí, hazlo»). Sonando los cuatro en todas
  // las canciones eran un catálogo, y un gesto que sale en todas acaba siendo muletilla (FB 11-17). Cada canción recorre
  // esta baraja: seis parejas y, de vez en cuando, uno solo. Recorrido, no sorteo (el sorteo daba rachas); la cara decide
  // por dónde empieza.
  const BARAJA_DE_INSTRUMENTOS = [
    ['organo', 'caja'], ['tremolo', 'campana'], ['organo', 'tremolo'], ['caja'], ['campana', 'caja'],
    ['organo', 'campana'], ['tremolo', 'caja'], ['organo'],
  ];
  function instrumentosDeLaCancion() {
    const estado = window.state || {};
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const cara = String((estado.autoComposerSongRecipe || {}).name || '');
    let mezcla = 2166136261 >>> 0;
    for (const letra of cara) mezcla = Math.imul(mezcla ^ letra.charCodeAt(0), 16777619) >>> 0;
    return BARAJA_DE_INSTRUMENTOS[(cancion + (mezcla % BARAJA_DE_INSTRUMENTOS.length)) % BARAJA_DE_INSTRUMENTOS.length];
  }

  function faseDelCompas(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function' || compas < 0) return '';
    const fase = window.getAutoComposerPhaseAtBar(compas);
    return fase && fase.key ? String(fase.key) : '';
  }

  /** La tónica de la cara y sus intervalos, o null. */
  function escalaViva() {
    const estado = window.state || {};
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const tonica = Math.round(Number(estado.autoComposerPhraseRoot) + (Number(estado.autoComposerKeyShift) || 0));
    if (!Array.isArray(intervalos) || intervalos.length < 5 || !Number.isFinite(tonica)) return null;
    return { tonica, intervalos };
  }

  /** La tónica llevada a la octava que empieza en `suelo`. */
  function tonicaDesde(escala, suelo) {
    let nota = escala.tonica;
    while (nota < suelo) nota += 12;
    while (nota >= suelo + 12) nota -= 12;
    return nota;
  }

  function pedirLosBancosQueFalten(lleva) {
    if (typeof window.isBankCached !== 'function' || typeof window.preloadInstrumentBanks !== 'function') return;
    const faltan = lleva.map((instrumento) => BANCOS[instrumento]).filter((banco) => banco && !window.isBankCached(banco));   // solo los de esta canción
    const enVuelo = typeof window.precargasDeBancosActivas === 'function' ? window.precargasDeBancosActivas() : 0;
    if (!faltan.length || enVuelo > 0) return;
    const carga = window.preloadInstrumentBanks(faltan);
    if (carga && carga.catch) carga.catch((error) => window.RedDeFallos?.anotar(error, 'instrumentos de terror: un banco no cargó'));
  }

  /** La muestra más cercana a la nota: { buffer, cents }. */
  function muestraPara(banco, nota) {
    const zonas = typeof window.getCachedBankSampleMap === 'function' ? window.getCachedBankSampleMap(banco) : null;
    if (!Array.isArray(zonas) || !zonas.length) return null;
    let mejor = null;
    for (const zona of zonas) {
      const notaDeLaZona = Number.isFinite(Number(zona.rootMidi)) ? Number(zona.rootMidi) : Number(zona.midi);
      const capas = Array.isArray(zona.layers) ? zona.layers : [];
      const buffer = zona.buffer || (capas.length ? (capas[capas.length - 1].buffer || capas[0].buffer) : null);
      if (!buffer || !Number.isFinite(notaDeLaZona)) continue;
      const distancia = Math.abs(notaDeLaZona - nota);
      if (!mejor || distancia < mejor.distancia) mejor = { buffer, distancia, cents: (nota - notaDeLaZona) * 100 };
    }
    return mejor;
  }

  function cadenaDelContexto(contexto) {
    let cadena = cadenaPorContexto.get(contexto);
    if (cadena) return cadena;
    const salida = contexto.createGain();
    const destino = typeof window.busDelContexto === 'function'
      ? window.busDelContexto(contexto, window.masterBus, window.musicBus) : (window.masterBus || contexto.destination);
    salida.connect(destino);
    // La sala: dos ecos cruzados y oscuros. Lejos, en una nave.
    const envio = contexto.createGain(); envio.gain.value = ENVIO_A_LA_SALA;
    const ecoIzquierdo = contexto.createDelay(1); ecoIzquierdo.delayTime.value = 0.29;
    const ecoDerecho = contexto.createDelay(1); ecoDerecho.delayTime.value = 0.41;
    const oscuro = contexto.createBiquadFilter(); oscuro.type = 'lowpass'; oscuro.frequency.value = 2600;
    const vuelta = contexto.createGain(); vuelta.gain.value = 0.52;
    const ladoIzquierdo = contexto.createStereoPanner(); ladoIzquierdo.pan.value = -0.7;
    const ladoDerecho = contexto.createStereoPanner(); ladoDerecho.pan.value = 0.7;
    salida.connect(envio).connect(oscuro).connect(ecoIzquierdo);
    ecoIzquierdo.connect(ecoDerecho);
    ecoDerecho.connect(vuelta).connect(oscuro);
    ecoIzquierdo.connect(ladoIzquierdo).connect(destino);
    ecoDerecho.connect(ladoDerecho).connect(destino);
    cadena = { salida };
    cadenaPorContexto.set(contexto, cadena);
    return cadena;
  }

  /** Una nota de un banco: entra en `ataque` segundos, aguanta hasta `cuando + segundos` y cae. Devuelve true si sonó. */
  function tocar(banco, nota, cuando, segundos, { nivel, nivelFinal = nivel, ataque = 0.02, suelta = 0.4, lado = 0, cents = 0 }) {
    const contexto = window.audioCtx;
    const muestra = muestraPara(banco, nota);
    if (!contexto || !muestra) return false;
    const fuente = contexto.createBufferSource();
    fuente.buffer = muestra.buffer;
    fuente.detune.value = muestra.cents + cents;
    const envolvente = contexto.createGain();
    envolvente.gain.setValueAtTime(0.0001, cuando);
    envolvente.gain.linearRampToValueAtTime(nivel, cuando + ataque);
    envolvente.gain.linearRampToValueAtTime(nivelFinal, cuando + Math.max(ataque + 0.01, segundos));
    envolvente.gain.setTargetAtTime(0.0001, cuando + Math.max(ataque + 0.01, segundos), suelta / 3);
    const paneo = contexto.createStereoPanner();
    paneo.pan.value = lado;
    fuente.connect(envolvente).connect(paneo).connect(cadenaDelContexto(contexto).salida);
    fuente.start(cuando);
    fuente.stop(cuando + segundos + suelta * 2);
    return true;
  }

  /** Cuánto lleva recorrido de su subida este compás (0..1), o null si no es subida. */
  function avanceDeLaSubida(compas) {
    if (faseDelCompas(compas) !== 'build') return null;
    // LA SUBIDA ROTA (forma-de-dark.js): la tensión vuelve a empezar después del compás que se quedó sin suelo.
    const seRompioAntesDe = (candidato) => Boolean(window.MiedoDeDark && window.MiedoDeDark.forma && window.MiedoDeDark.forma.gesto(candidato - 1) === 'subida-rota');
    let primero = compas;
    while (compas - primero < COMPASES_QUE_SE_MIRAN && faseDelCompas(primero - 1) === 'build' && !seRompioAntesDe(primero)) primero -= 1;
    let ultimo = compas;
    while (ultimo - compas < COMPASES_QUE_SE_MIRAN && faseDelCompas(ultimo + 1) === 'build') ultimo += 1;
    return (compas - primero + 1) / (ultimo - primero + 1);
  }

  function organo(escala, fase, compas, cuando, segundosDelCompas) {
    const grave = tonicaDesde(escala, 48);
    if (fase === 'peak' || fase === 'final') {
      if (compas % COMPASES_DEL_BLOQUE !== 0) return;
      // Tónica, quinta, octava y la segunda menor de arriba rozando: el acorde que no descansa.
      [[grave, 1, 0], [grave + 7, 0.8, -0.3], [grave + 12, 0.9, 0.3], [grave + 25, 0.5, 0]].forEach(([nota, peso, lado]) => {
        tocar(BANCOS.organo, nota, cuando, segundosDelCompas * 2, { nivel: NIVELES.organo * peso, nivelFinal: NIVELES.organo * peso * 0.7, ataque: 0.03, suelta: 0.9, lado });
      });
    } else if (fase === 'break' && compas % 2 === 0) {
      tocar(BANCOS.organo, grave - 12, cuando, segundosDelCompas * 2, { nivel: NIVELES.pedal, ataque: 0.4, suelta: 1.2 });
      tocar(BANCOS.organo, grave - 5, cuando, segundosDelCompas * 2, { nivel: NIVELES.pedal * 0.7, ataque: 0.6, suelta: 1.2 });
    }
  }

  function tremolo(escala, fase, compas, cuando, segundosDelCompas, esVacio) {
    const aguda = tonicaDesde(escala, 72);
    if (!dirige('tremolo', compas)) return;
    const avance = esVacio ? null : avanceDeLaSubida(compas);   // en un vacío (también el compás roto de la subida) el racimo calla
    if (avance !== null) {
      // El racimo del suspense: crece con la subida, cada voz a un lado.
      const nivel = NIVELES.tremolo * (0.25 + 0.75 * avance);
      [[aguda, -0.5], [aguda + 1, 0.5], [aguda + 6, 0]].forEach(([nota, lado]) => {
        tocar(BANCOS.tremolo, nota, cuando, segundosDelCompas, { nivel: nivel * 0.7, nivelFinal: nivel, ataque: 0.25, suelta: 0.3, lado });
      });
    } else if (esVacio) {
      tocar(BANCOS.tremolo, aguda + 13, cuando, segundosDelCompas, { nivel: NIVELES.tremolo * 0.5, ataque: 0.5, suelta: 0.8, lado: compas % 2 ? 0.4 : -0.4 });
    } else if (fase === 'groove' && compas % COMPASES_DEL_BLOQUE === COMPASES_DEL_BLOQUE - 1) {
      tocar(BANCOS.tremolo, aguda + 1, cuando, segundosDelCompas, { nivel: NIVELES.tremolo * 0.15, nivelFinal: NIVELES.tremolo * 0.6, ataque: 0.3, suelta: 0.2 });
    }
  }

  function cajaDeMusica(fase, compas, pasoDelCompas, cuando, segundosPorPaso) {
    if (!/^(break|intro|outro)$/.test(fase) || (fase === 'intro' && compas < 2) || !dirige('caja', compas)) return;
    const frase = window.MiedoDeDark && window.MiedoDeDark.frase;
    if (!frase || typeof frase.notasDelMotivo !== 'function') return;
    for (const { paso, altura, pasos } of frase.notasDelMotivo(compas)) {
      if (paso !== pasoDelCompas) continue;
      tocar(BANCOS.caja, altura + 12, cuando, Math.max(0.5, segundosPorPaso * pasos), { nivel: NIVELES.caja, ataque: 0.004, suelta: 1.5, lado: 0.25, cents: CENTS_DE_LA_CAJA_DESAFINADA });
    }
  }

  function campana(escala, fase, compas, cuando, esVacio) {
    const entraLaSeccion = faseDelCompas(compas - 1) !== fase && /^(break|peak|final)$/.test(fase);
    if ((!esVacio && !entraLaSeccion) || !dirige('campana', compas)) return;
    tocar(BANCOS.campana, tonicaDesde(escala, 60), cuando, 3.5, { nivel: NIVELES.campana, ataque: 0.004, suelta: 2.5 });
  }

  /** Llamado en cada paso del secuenciador (MiedoDeDark.alPaso). `esVacio`: el compás es un vacío de dark. */
  function paso(pasoEnElCompas, cuando, pasoAbsoluto, esVacio) {
    const ajustes = window.MiedoDeDark ? window.MiedoDeDark.ajustes : {};
    if (ajustes.instrumentosDeTerror === false) return;
    if (!window.audioCtx || !Number.isFinite(Number(cuando)) || !Number.isFinite(Number(pasoAbsoluto))) return;
    if (String((window.state || {}).autoComposerGenre || '').toLowerCase() !== 'dark') return;
    const pasoDelCompas = ((Math.round(Number(pasoEnElCompas) || 0) % PASOS_POR_COMPAS) + PASOS_POR_COMPAS) % PASOS_POR_COMPAS;
    const compas = Math.floor(Number(pasoAbsoluto) / PASOS_POR_COMPAS);
    const fase = faseDelCompas(compas);
    const segundosPorPaso = typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0 ? Number(window.stepDuration()) : 0.115;
    const lleva = instrumentosDeLaCancion();
    if (lleva.includes('caja')) cajaDeMusica(fase, compas, pasoDelCompas, cuando, segundosPorPaso);
    if (pasoDelCompas !== 0) return;
    pedirLosBancosQueFalten(lleva);
    const escala = escalaViva();
    if (!escala) return;
    const segundosDelCompas = segundosPorPaso * PASOS_POR_COMPAS;
    if (lleva.includes('organo')) organo(escala, fase, compas, cuando, segundosDelCompas);
    if (lleva.includes('tremolo')) tremolo(escala, fase, compas, cuando, segundosDelCompas, esVacio);
    if (lleva.includes('campana')) campana(escala, fase, compas, cuando, esVacio);
  }

  if (window.MiedoDeDark) window.MiedoDeDark.terror = { paso, instrumentosDeLaCancion, bancos: Object.values(BANCOS) };
})();
