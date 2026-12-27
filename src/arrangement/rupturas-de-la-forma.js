/**
 * LAS RUPTURAS DE LA FORMA — no todas las canciones respiran igual (2026-11-02, «los breaks son muy predecibles, a veces demasiado
 * largos, es muy mecánico»). Medido: 23 de 24 canciones con un solo break y 22 de 23 de ocho compases exactos. Y ocho compases son
 * 22 s a 85 BPM pero 11 s a 170: la regla iba en compases, no en lo que se siente. Qué capas suenan dentro ya lo varía la baraja de
 * breaks; esto decide cuántos hay y cuánto duran. Cada canción saca una carta por su número (?n= suena igual):
 *   sin · corto · medio · largo · doble (dos cortos, uno en el clímax) · parada (sin break: medio compás de silencio total antes del clímax).
 * Bolsa sin reemplazo: salen todas antes de repetir, como las caras.
 * Se hace sobre las SECCIONES, para que fase y sección cambien a la vez (check:forma). Cuelga de FormaPorSecciones.
 * GENEROS_SIN_RUPTURA (trance, con su gran break, y dark, con su forma propia) se queda fuera; los demás sacan carta.
 */
(function () {
  'use strict';

  // + soul, pop, funk, reggae, reggaetón y celta (2026-11-17, «¿ves más fórmulas fuera del club?»). Medido en tres canciones
  // de cada uno: 18 de 18 con un solo break de ocho compases exactos; en hiphop y rock, que ya sacaban carta, salían
  // canciones sin break, de cuatro y de ocho.
  // + techno, hardtechno, psytrance y drumandbass (2026-11-19, detector de fórmulas): «siempre un solo break» en 4 de 4
  // canciones de cada uno. Trance sigue fuera: su gran break es el género y ya varía con los viajes.
  // + flamenco (2026-11-24, detector: un break de 8 y una intro de 8 en las cuatro canciones). La «parada» es el remate:
  // el silencio en seco antes de que entre todo.
  // + órbita (2026-12-04, detector: las cuatro canciones con la misma forma entera —intro 8, subida 8, pico 16, un break de
  // 8—). Es género virtual: el estado dice «ingravidez», así que el nombre llega de la forma (generoDeLaForma) y, en la
  // parada, de generoQueSuena.
  // + TODOS LOS DEMÁS salvo trance (2026-12-14, detector de fórmulas sobre los 65 géneros, 4 canciones cada uno): 37 géneros
  // con un solo break en las cuatro canciones y 28 con el break de 8 compases exactos —bandas, club, orquesta y calmos—. La
  // lista por géneros se quedaba siempre corta: cada medida encontraba los siguientes. Ahora entra todo lo que no sea trance.
  // Dark tampoco (12-14, revisión de dark): su forma la lleva forma-de-dark.js —el falso final pide un pico de 16 o más, la
  // subida que se rompe una subida de 12 y el break es donde canta su voz protagonista—, y la carta «sin» le quitaba el
  // break, la «doble» partía el pico y la «parada» ponía otro silencio seco encima del suyo.
  const GENEROS_SIN_RUPTURA = /^(trance|dark)$/;
  const tieneRuptura = (genero) => Boolean(genero) && !GENEROS_SIN_RUPTURA.test(String(genero));
  const CARTAS = ['corto', 'medio', 'largo', 'doble', 'parada', 'corto', 'medio', 'sin'];
  const COMPASES_POR_CARTA = { corto: 4, doble: 4, medio: 8, largo: 16 };
  // Lo que aguanta cada idioma: en house un break largo es el tema; en hiphop, a 85 BPM, 20 s sin base ya se hacen eternos.
  // Club: el break largo es parte del viaje, pero a 150-175 BPM 16 compases ya son 22-26 s (dnb y hard techno, más cortos).
  const SEGUNDOS_MAXIMOS = { house: 34, rock: 22, hiphop: 20, soul: 24, pop: 24, funk: 22, reggae: 24, reggaeton: 22, celtic: 20,
    techno: 30, psytrance: 30, hardtechno: 24, drumandbass: 22, flamenco: 24, orbita: 34 };
  // Los que entraron el 12-14, por familia: lo calmo y lo orquestal respira largo (un pasaje de 30 s es una sección, no un
  // hueco); el club, como techno; las bandas, como rock.
  const CALMOS = /^(ambient|newage|ingravidez|chillout|classical|orchestral|cinematic|acustico|nativeamerican|world|medieval|arabic|indian|lofi)$/;
  const DE_CLUB = /^(acid|deephouse|techhouse|minimal|jungle|dnb|edm|gabber|hardcore|breakbeat|dubstep|asiandub|industrial|goa|synthwave)$/;
  function segundosMaximosDe(genero) {
    if (SEGUNDOS_MAXIMOS[genero]) return SEGUNDOS_MAXIMOS[genero];
    if (CALMOS.test(genero)) return 32;
    if (DE_CLUB.test(genero)) return 28;
    return 22;
  }
  const FRASE = 4;

  function cartaDeLaCancion(genero, cancion) {
    const numero = Math.abs(Math.round(Number(cancion) || 0));
    const vuelta = Math.floor(numero / CARTAS.length);
    const bolsa = CARTAS.slice();
    for (let hueco = bolsa.length - 1; hueco > 0; hueco -= 1) {
      const otro = window.Semillas.indiceEstable(`${genero}|rupturas|${vuelta}|${hueco}`, hueco + 1);
      [bolsa[hueco], bolsa[otro]] = [bolsa[otro], bolsa[hueco]];
    }
    const carta = bolsa[numero % bolsa.length];
    // La PARADA (medio compás de silencio en seco antes del clímax) es un remate de banda y de pista. En lo calmo un corte
    // así no remata nada, asusta: allí esa carta es un break largo.
    return carta === 'parada' && CALMOS.test(String(genero)) ? 'largo' : carta;
  }
  function compasesPermitidos(carta, bpm, genero) {
    const segundosPorCompas = 240 / Math.max(40, Number(bpm) || 120);
    const tope = Math.max(FRASE, Math.floor(segundosMaximosDe(genero) / segundosPorCompas / FRASE) * FRASE);
    return Math.min(COMPASES_POR_CARTA[carta], tope);
  }

  function aplicar(genero, secciones, clavesDeFase, compases) {
    const iguales = { secciones, clavesDeFase };
    if (!tieneRuptura(genero) || compases < 48) return iguales;
    const estado = window.state || {};
    const indice = clavesDeFase.indexOf('break');
    if (indice < 1 || indice >= secciones.length - 1) return iguales;
    const carta = cartaDeLaCancion(genero, estado.autoComposerSongCounter);
    const nuevas = secciones.map((seccion) => ({ ...seccion }));
    const claves = clavesDeFase.slice();
    // ADÓNDE VAN LOS COMPASES QUE EL BREAK DEJA (2026-11-19, al llevar las rupturas al club). En banda el break desemboca
    // en el estribillo, que crece. En el club está pegado a la SUBIDA (antes o después), y crecerla dejaba subidas de 36-40
    // compases en techno y de 64 en psytrance: una subida que no llega. Van al vecino que NO es subida —el groove que
    // rueda más, o el pico—, y solo si los dos lo son, al de antes.
    const vecino = (claves[indice - 1] !== 'build') ? indice - 1 : (claves[indice + 1] !== 'build' ? indice + 1 : indice - 1);
    if (carta === 'sin' || carta === 'parada') {
      nuevas[indice] = { ...nuevas[vecino], bars: nuevas[indice].bars };
      claves[indice] = claves[vecino];
      return { secciones: nuevas, clavesDeFase: claves };
    }
    const objetivo = compasesPermitidos(carta, estado.bpm, genero);
    const sobra = nuevas[indice].bars - objetivo;
    // En banda, al estribillo de después, como siempre; en el club (break pegado a una subida), al vecino de arriba.
    const pegadoAUnaSubida = claves[indice - 1] === 'build' || claves[indice + 1] === 'build';
    const destino = pegadoAUnaSubida ? vecino : indice + 1;
    if (sobra > 0) nuevas[destino].bars += sobra;
    else if (sobra < 0 && nuevas[destino].bars + sobra >= FRASE * 2) nuevas[destino].bars += sobra;
    else return iguales;
    nuevas[indice].bars = objetivo;
    if (carta === 'doble') {
      const clima = claves.findIndex((clave, posicion) => posicion > indice && (clave === 'peak' || clave === 'final') && nuevas[posicion].bars >= FRASE * 3);
      if (clima > 0) {
        const parte = nuevas[clima].bars - FRASE;
        nuevas.splice(clima, 1, { ...nuevas[clima], bars: parte }, { ...nuevas[indice], bars: FRASE, __breakAnadido: true });
        claves.splice(clima, 1, claves[clima], 'break');
      }
    }
    return { secciones: nuevas, clavesDeFase: claves };
  }

  // LA PARADA SECA: toda la banda calla medio compás justo antes del clímax. Con la canción sin break, ese compás es todo el respiro: los
  // mismos buses que el silencio del drop, y solo en directo (el render offline va por trozos). Una vez por canción.
  let paradaHechaEn = null;
  function generoQueSuena(estado) {
    const enOrbita = typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode();
    return enOrbita ? 'orbita' : String(estado.autoComposerGenre || '').toLowerCase();
  }
  function tick() {
    const estado = window.state || {};
    const genero = generoQueSuena(estado);
    if (!tieneRuptura(genero) || window.CancionPartida?.esPartida(genero) || window.__RADIO_RENDER_OFFLINE === true || !window.audioCtx) return;
    if (cartaDeLaCancion(genero, estado.autoComposerSongCounter) !== 'parada' || paradaHechaEn === estado.autoComposerSongCounter) return;
    const plan = window.PlanDeCancion?.actual?.();
    if (!plan || !Number.isFinite(plan.climaxEnBar) || window.PlanDeCancion.barActual() !== plan.climaxEnBar - 1) return;
    paradaHechaEn = estado.autoComposerSongCounter;
    const compas = 240 / Math.max(40, Number(estado.bpm) || 120);
    const inicio = window.audioCtx.currentTime + compas * 0.5;
    const fin = window.audioCtx.currentTime + compas;
    const buses = window.getBusPreGainNodes?.() || {};
    for (const nodo of [buses.music, buses.drums]) {
      if (!nodo || !nodo.gain) continue;
      const actual = Math.max(0.0005, Number(nodo.gain.value) || 0.8);
      nodo.gain.setValueAtTime(actual, inicio - 0.008);
      nodo.gain.linearRampToValueAtTime(0.0005, inicio + 0.012);
      nodo.gain.setValueAtTime(0.0005, fin - 0.012);
      nodo.gain.linearRampToValueAtTime(actual, fin + 0.006);
    }
  }

  // LA INTRO TAMPOCO DURA SIEMPRE LO MISMO (2026-11-19, detector de fórmulas: 16 compases en techno, hard techno y trance,
  // 8 en soul, celta y salsa y 4 en hiphop, en las cuatro canciones de cada uno). Cada canción toma un largo de su género
  // por su número (canciones seguidas, largos distintos); lo que la intro gana o pierde lo devuelve o lo pone la sección de
  // después, que no baja de dos frases (si no puede, la intro se queda como estaba). En el club los largos van de 8 a 32:
  // la intro es la pista de aterrizaje del DJ; en banda, de 4 a 16, y en celta y hiphop no pasa de 8 (una intro de 16 en
  // un reel o a 90 BPM ya es otra sección).
  const LARGOS_DE_INTRO = {
    techno: [16, 8, 32], hardtechno: [16, 8, 32], trance: [16, 32, 8], drumandbass: [24, 16, 32],   // dnb: 24 en 3 de 4 (11-19)
    soul: [8, 4, 16], salsa: [8, 16, 4], celtic: [8, 4], hiphop: [4, 8],
    orbita: [8, 16, 4],   // el despegue: de una frase, de dos o casi en marcha (12-04, detector: intro de 8 en las cuatro)
    flamenco: [8, 4, 12],   // la salida de guitarra: corta, de una frase o de tres (a 60 BPM, 16 compases ya son un minuto)
    // 2026-12-14, detector sobre los 65 géneros: la intro igual en las cuatro canciones de 25 de ellos.
    acid: [16, 8, 32], deephouse: [16, 32, 8], techhouse: [16, 8, 32],   // club: la pista de aterrizaje del DJ
    ambient: [16, 8, 24], newage: [16, 8, 24], ingravidez: [16, 24, 8],   // calmos: el aire tarda en llenarse, o no
    arabic: [16, 8],   // el taqsim de entrada: largo o de una frase
    classical: [8, 4, 16], orchestral: [8, 16, 4], cinematic: [8, 4, 16], medieval: [8, 4], nativeamerican: [8, 16], world: [8, 4, 16],
    disco: [8, 16, 4], funkrock: [8, 4], hardrock: [8, 4, 16], punk: [8, 4], latin: [8, 4, 16], mixed: [8, 4, 16], fusion: [8, 16, 4],
    lofi: [8, 4, 16], gypsyswing: [8, 4], trap: [8, 4],
    country: [4, 8], grunge: [4, 8],   // el riff o el rasgueo arrancan casi en marcha
  };
  function introDeLaCancion(genero, forma) {
    const largos = LARGOS_DE_INTRO[genero];
    if (!largos || !forma || !Array.isArray(forma.secciones) || forma.clavesDeFase[0] !== 'intro' || forma.clavesDeFase[1] === 'intro') return forma;
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    const largo = largos[cancion % largos.length];
    const secciones = forma.secciones.map((seccion) => ({ ...seccion }));
    const diferencia = largo - secciones[0].bars;
    if (!diferencia || secciones.length < 3 || secciones[1].bars - diferencia < FRASE * 2) return forma;
    secciones[0].bars = largo;
    secciones[1].bars -= diferencia;
    return { secciones, clavesDeFase: forma.clavesDeFase };
  }
  // LA SUBIDA TIENE QUE LLEGAR (2026-11-19, «mira eso raro»: dnb jump-up con 56 compases de subida, neuro con 40 y 32).
  // No venía de las rupturas: la partitura única varía el arco del club (corte temprano: el break y la subida se cambian
  // de sitio, y los largos respiran al azar), y una fase de subida larga sale troceada en dos o tres secciones «Build»
  // seguidas, 77 s de subida a 174 BPM. Un tramo de subidas seguidas no pasa de SEGUNDOS_DE_SUBIDA; lo que sobra va al
  // drop que viene detrás (el pico es donde se queda la canción, 11-14) o, si detrás no hay pico, al vecino de delante.
  // EL TOPE CAMBIA POR CANCIÓN (mismo día, detector de fórmulas): con 45 s fijos, las cuatro subidas de psytrance
  // salían de 24 compases exactos —el tope, recortándolas a todas igual—. 45, 32 o 39 s según el número de canción.
  const SEGUNDOS_DE_SUBIDA = [45, 32, 39];
  function subidaQueLlega(forma) {
    if (!forma || !Array.isArray(forma.secciones)) return forma;
    const estado = window.state || {};
    const segundosPorCompas = 240 / Math.max(40, Number(estado.bpm) || 120);
    const segundos = SEGUNDOS_DE_SUBIDA[Math.abs(Math.round(Number(estado.autoComposerSongCounter) || 0)) % SEGUNDOS_DE_SUBIDA.length];
    const tope = Math.max(FRASE * 2, Math.floor(segundos / segundosPorCompas / FRASE) * FRASE);
    let secciones = null;
    const claves = forma.clavesDeFase;
    for (let inicio = 0; inicio < claves.length; inicio += 1) {
      if (claves[inicio] !== 'build' || claves[inicio - 1] === 'build') continue;
      let fin = inicio;
      while (claves[fin + 1] === 'build') fin += 1;
      const delTramo = (secciones || forma.secciones).slice(inicio, fin + 1).reduce((suma, seccion) => suma + seccion.bars, 0);
      if (delTramo <= tope) continue;
      const destino = /^(peak|final)$/.test(claves[fin + 1]) ? fin + 1 : (inicio > 0 ? inicio - 1 : -1);
      if (destino < 0) continue;
      secciones = secciones || forma.secciones.map((seccion) => ({ ...seccion }));
      // Se recorta desde la ÚLTIMA subida hacia atrás (la primera arranca la escalada), cada una hasta una frase.
      let sobra = delTramo - tope;
      for (let indice = fin; indice >= inicio && sobra > 0; indice -= 1) {
        const quitable = Math.min(sobra, secciones[indice].bars - FRASE);
        secciones[indice].bars -= quitable;
        secciones[destino].bars += quitable;
        sobra -= quitable;
      }
    }
    return secciones ? { secciones, clavesDeFase: claves } : forma;
  }
  // LA SUBIDA DE SALSA TAMPOCO DURA SIEMPRE LO MISMO (2026-11-20, detector de fórmulas: 8 compases en las cuatro canciones).
  // La salsa va en bloques de clave, pero el bloque que lleva al mambo no tiene un largo fijo: un cierre corto de 4, el de 8
  // o un montuno que crece 16. Como la intro: cada canción toma su largo por su número y la sección de delante pone o recoge
  // la diferencia sin bajar de dos frases (si no puede, la subida se queda como estaba). Va antes del tope en segundos.
  // + techno y house (2026-12-05, detector: la subida de 16 compases en las cuatro canciones de cada uno). En la pista la
  // subida es de una frase larga, de media (la que llega casi sin avisar) o de frase y media; el redoble y el filtro ya se
  // estiran solos a lo que dure la sección.
  const LARGOS_DE_SUBIDA = { salsa: [8, 4, 16], techno: [16, 8, 24], house: [16, 8, 24] };
  function subidaDeLaCancion(genero, forma) {
    const largos = LARGOS_DE_SUBIDA[genero];
    if (!largos || !forma || !Array.isArray(forma.secciones)) return forma;
    const largo = largos[Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0)) % largos.length];
    const claves = forma.clavesDeFase;
    const secciones = forma.secciones.map((seccion) => ({ ...seccion }));
    let cambiada = false;
    for (let inicio = 1; inicio < claves.length; inicio += 1) {
      if (claves[inicio] !== 'build' || claves[inicio - 1] === 'build' || claves[inicio - 1] === 'intro') continue;
      let fin = inicio;
      while (claves[fin + 1] === 'build') fin += 1;
      const delTramo = secciones.slice(inicio, fin + 1).reduce((suma, seccion) => suma + seccion.bars, 0);
      const diferencia = largo - delTramo;
      // La diferencia la absorbe la última subida del tramo (la primera arranca la escalada) y la paga la sección de delante.
      if (!diferencia || secciones[fin].bars + diferencia < FRASE || secciones[inicio - 1].bars - diferencia < FRASE * 2) continue;
      secciones[fin].bars += diferencia;
      secciones[inicio - 1].bars -= diferencia;
      cambiada = true;
    }
    return cambiada ? { secciones, clavesDeFase: claves } : forma;
  }
  // La canción que se parte en dos trae su único corte escrito: ni «sin» se lo quita ni «doble» le pone otro.
  const rupturasEIntro = (genero, secciones, clavesDeFase, compases) => (window.CancionPartida?.esPartida(genero))
    ? { secciones: window.CancionPartida.ajustarElCorte(secciones, clavesDeFase), clavesDeFase }
    : subidaQueLlega(subidaDeLaCancion(String(genero || ''), introDeLaCancion(String(genero || ''), aplicar(genero, secciones, clavesDeFase, compases))));

  // La carta de la canción que suena, para las varas (2026-12-16): con «sin» o «parada» la canción no tiene break a
  // propósito y el lector de dramaturgia no puede acusarla de no respirar (la parada, además, solo suena en directo).
  const cartaDeLaCancionQueSuena = () => {
    const estado = window.state || {};
    const genero = generoQueSuena(estado);
    return tieneRuptura(genero) && !window.CancionPartida?.esPartida(genero) ? cartaDeLaCancion(genero, estado.autoComposerSongCounter) : null;
  };
  if (window.FormaPorSecciones) Object.assign(window.FormaPorSecciones, { rupturas: rupturasEIntro, tickDeRupturas: tick, cartaDeRuptura: cartaDeLaCancionQueSuena });
})();
