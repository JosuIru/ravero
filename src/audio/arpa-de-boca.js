/**
 * ARPA DE BOCA — el «boing» rítmico a la tónica, en algunas canciones (2026-11-08)
 * ============================================================================
 * El usuario: «para country y alguno más que lo pueda usar, ¿tenemos arpa de boca?». El banco `jaw-harp` (FreePats,
 * CC0) estaba montado como un instrumento cromático, una muestra por tecla, y balkan lo sacaba de solista. Medido
 * muestra a muestra: TODAS suenan en la misma nota (~68 Hz, un Do#2 bajo), como un arpa de boca de verdad, que tiene
 * una sola lengüeta; lo que cambia de una a otra es la boca. Las teclas 59-83 son 25 «boing» largos con 25 formas de
 * boca; las 36-58, golpes cortos casi sin nota. De solista tocaba siempre Do# pidiera la nota que pidiera.
 *
 * Aquí se toca como se toca: siempre la TÓNICA del tema (la muestra transpuesta, ±6 semitonos) y en ritmo, con la
 * batería. En cada tiempo un boing largo; entre medias, golpes cortos. La «melodía» del arpa de boca es la de la boca:
 * cada canción elige cuatro formas y las recorre en el mismo orden, tiempo a tiempo, como un motivo de armónicos.
 * Cada cuatro compases, el último tiempo es un redoble de golpes cortos.
 *
 *   · CUÁNDO: en algunas canciones, sembrado por canción (la misma canción, la misma decisión), y solo en estrofas,
 *     estribillos y solos: calla en la intro, los breaks, el puente y el final.
 *   · DÓNDE: country (el antiguo y el de vaquero: outlaw, bluegrass, a veces honky-tonk y western swing), la India (el
 *     morsing de la carnática, junto a la tabla) y la balcánica (la drymba eslava).
 *   · POR DÓNDE: al bus de música tras un pasa-altos de 140 Hz: la fundamental de 50-90 Hz pisaría al bajo, y lo que se
 *     oye de un arpa de boca son los armónicos que abre la boca.
 *
 * Diagnóstico: ArpaDeBoca.estado(). Para probarla en todas las canciones: ArpaDeBoca.forzar(true).
 */
(function () {
  'use strict';

  const BANCO = 'jaw-harp';
  // La nota de la lengüeta, medida por autocorrelación en las 25 muestras largas: 68 Hz (36,6-36,8).
  const NOTA_DE_LA_LENGUETA = 36.7;
  const BOINGS = Array.from({ length: 25 }, (_, indice) => 59 + indice);
  const GOLPES_CORTOS = Array.from({ length: 23 }, (_, indice) => 36 + indice).filter((midi) => midi !== 57);   // la 57 dura 0,1 s: un clic
  // Qué parte de las canciones lo lleva, por género y cara. Sin cara en la tabla, el valor `*` del género.
  const PARTE_DE_CANCIONES = {
    country: { outlaw: 0.6, bluegrass: 0.5, 'honky-tonk': 0.3, 'western-swing': 0.25, '*': 0 },
    indian: { '*': 0.5 },
    balkan: { '*': 0.3 },
    balkanbeats: { '*': 0.2 },
  };
  const SECCIONES_QUE_TOCA = /^(verse|chorus|solo|groove|variation|build|peak|drop|final|hook|pre-?chorus)/;   // la India: alap (intro, calla) → groove → variation
  // Un tiempo, en semicorcheas. L = boing (vuelve a pulsar la lengüeta), S = golpe corto, s = golpe corto suave.
  const PATRONES = {
    tren: ['L', null, 'S', null],
    galope: ['L', null, 's', 'S'],
    trote: ['L', 's', 'S', 's'],
    morsing: ['L', 'S', 's', 'S'],
  };
  const PATRONES_POR_GENERO = { country: ['tren', 'galope', 'trote'], indian: ['morsing', 'trote'], balkan: ['galope', 'trote'], balkanbeats: ['tren', 'galope'] };
  const NIVEL_DEL_GOLPE = { L: 0.62, S: 0.4, s: 0.22 };
  // Medido en country (render con y sin, el lazo de sonoridad apagado): a 0,9 quedaba 10 dB bajo la mezcla y a 6-9 dB en
  // los medios, casi de solista. A 0,45, unos 16 dB por debajo: color de fondo, que es lo que es.
  const NIVEL = 0.45;

  let forzada = false;
  let decisionGuardada = { clave: null, decision: null };
  let cadena = null;
  const diagnostico = { golpes: 0, ultimoMotivoDeSilencio: null, decision: null };

  function normalizar(texto) { return String(texto || '').toLowerCase(); }
  function estadoVivo() { return window.state || {}; }

  /** ¿Lleva arpa de boca esta canción, con qué patrón y qué cuatro formas de boca? null si no. */
  function decisionDeLaCancion() {
    const estado = estadoVivo();
    const genero = normalizar(estado.autoComposerGenre);
    const cara = normalizar((estado.autoComposerSongRecipe || {}).name);
    const cancion = Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0));
    const clave = `${genero}:${cara}:${cancion}:${forzada}`;
    if (decisionGuardada.clave === clave) return decisionGuardada.decision;
    const porCara = PARTE_DE_CANCIONES[genero];
    const parte = porCara ? (Number.isFinite(porCara[cara]) ? porCara[cara] : porCara['*']) : 0;
    const dado = window.Semillas.azar(genero, cancion, `arpa-de-boca:${cara}`);
    let decision = null;
    if (porCara && (forzada || dado() < parte)) {
      const patrones = PATRONES_POR_GENERO[genero] || ['tren'];
      const boca = BOINGS.slice();
      const formas = [];
      while (formas.length < 4) formas.push(boca.splice(Math.floor(dado() * boca.length), 1)[0]);
      decision = { patron: patrones[Math.floor(dado() * patrones.length)], formas, cortos: GOLPES_CORTOS.filter(() => dado() < 0.5) };
      if (decision.cortos.length < 3) decision.cortos = GOLPES_CORTOS.slice(0, 3);
    }
    decisionGuardada = { clave, decision };
    diagnostico.decision = decision;
    return decision;
  }

  // Como el taller de industrial: la precarga es «la última gana» y una nueva corta la que va en vuelo, así que se
  // vuelve a pedir mientras no haya otra cargando (el banco ya va en la precarga de sus géneros; esto es la red).
  function bancoListo() {
    if (typeof window.isBankCached !== 'function') return false;
    if (window.isBankCached(BANCO)) return true;
    const enVuelo = typeof window.precargasDeBancosActivas === 'function' ? window.precargasDeBancosActivas() : 0;
    if (enVuelo === 0 && typeof window.preloadInstrumentBanks === 'function') {
      const carga = window.preloadInstrumentBanks([BANCO]);
      if (carga && carga.catch) carga.catch((error) => window.RedDeFallos?.anotar(error, 'arpa de boca: el banco no cargó'));
    }
    return false;
  }

  /** El pasa-altos propio, del contexto que suena (el export offline trae otro). */
  function entradaDeLaCadena(contexto) {
    if (cadena && cadena.contexto === contexto) return cadena.pasaAltos;
    const pasaAltos = contexto.createBiquadFilter();
    pasaAltos.type = 'highpass'; pasaAltos.frequency.value = 140; pasaAltos.Q.value = 0.7;
    pasaAltos.connect(window.busDelContexto(contexto, window.musicBus, window.masterBus));
    cadena = { contexto, pasaAltos };
    return pasaAltos;
  }

  /** Cents que llevan la lengüeta a la tónica viva, a lo más cerca (±6 semitonos). */
  function centsHaciaLaTonica() {
    const tonica = window.KeyModulation && typeof window.KeyModulation.tonicaViva === 'function' ? window.KeyModulation.tonicaViva(48) : 48;
    let distancia = (((tonica - NOTA_DE_LA_LENGUETA) % 12) + 12) % 12;
    if (distancia > 6) distancia -= 12;
    return distancia * 100 + (window.TocarEncima?.centsDeAfinacion?.() || 0);
  }

  /** Lo que toca en este paso: 'L', 'S', 's' o null. */
  function golpeDelPaso(decision, paso, pasosDelCompas, compas) {
    // Compases que no son de tiempos de cuatro semicorcheas (7/8, 11/8…): boing en el uno y corto en cada corchea.
    if (pasosDelCompas % 4 !== 0) return paso === 0 ? 'L' : (paso % 2 === 0 ? 'S' : null);
    const tiempo = Math.floor(paso / 4);
    const ultimoTiempo = tiempo === pasosDelCompas / 4 - 1;
    if (ultimoTiempo && compas % 4 === 3) return paso % 4 === 0 ? 'S' : 's';   // el redoble que cierra la frase
    return PATRONES[decision.patron][paso % 4];
  }

  function disparar(seqStep, tiempo) {
    const decision = decisionDeLaCancion();
    if (!decision) { diagnostico.ultimoMotivoDeSilencio = 'canción sin arpa de boca'; return 0; }
    const estado = estadoVivo();
    const seccion = normalizar(estado.autoComposerMacroPhase);
    if (!SECCIONES_QUE_TOCA.test(seccion)) { diagnostico.ultimoMotivoDeSilencio = `calla en ${seccion || 'la intro'}`; return 0; }
    if (!bancoListo()) { diagnostico.ultimoMotivoDeSilencio = 'el banco no ha cargado'; return 0; }
    const contexto = window.audioCtx;
    const pasosDelCompas = Number(window.STEPS);
    if (!contexto || !(pasosDelCompas > 0)) return 0;
    const paso = ((Number(seqStep) || 0) % pasosDelCompas + pasosDelCompas) % pasosDelCompas;
    const compas = Math.round(Number(estado.autoComposerBarsSinceGenreChange) || 0);
    const golpe = golpeDelPaso(decision, paso, pasosDelCompas, compas);
    if (!golpe) return 0;
    const dado = window.Semillas.azar(normalizar(estado.autoComposerGenre), compas, `arpa-de-boca:${paso}`);
    const duracionDelPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) || 0.12 : 0.12;
    let muestra;
    let duracion;
    if (golpe === 'L') {
      // La boca recorre sus cuatro formas tiempo a tiempo; el boing suena hasta el siguiente golpe (la lengüeta se vuelve a pulsar).
      muestra = decision.formas[(compas * Math.max(1, pasosDelCompas / 4) + Math.floor(paso / 4)) % decision.formas.length];
      let hastaElSiguiente = 1;
      while (hastaElSiguiente < pasosDelCompas && !golpeDelPaso(decision, (paso + hastaElSiguiente) % pasosDelCompas, pasosDelCompas, compas)) hastaElSiguiente += 1;
      duracion = hastaElSiguiente * duracionDelPaso + 0.03;
    } else {
      muestra = decision.cortos[Math.floor(dado() * decision.cortos.length)];
    }
    const nivel = NIVEL_DEL_GOLPE[golpe] * NIVEL * (0.84 + dado() * 0.32);   // ±1,5 dB: una mano, no una máquina
    window.PercusionDeMuestras.tocarBuffer(BANCO, muestra, tiempo, nivel, centsHaciaLaTonica() + (dado() - 0.5) * 10,
      contexto, entradaDeLaCadena(contexto), duracion ? { duracion } : undefined);
    diagnostico.golpes += 1;
    diagnostico.ultimoMotivoDeSilencio = null;
    return 1;
  }

  window.ArpaDeBoca = {
    disparar,
    forzar(valor) { forzada = valor !== false; decisionGuardada = { clave: null, decision: null }; },
    estado: () => ({ ...diagnostico, forzada }),
  };
})();
