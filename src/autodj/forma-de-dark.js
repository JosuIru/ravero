/**
 * LA FORMA DE DARK — el falso final y la subida que se rompe (2026-12-13)
 * ============================================================================
 * El usuario: «me refiero más a la composición… las frases, las formas». La forma de dark seguía siendo la de un tema de
 * club —intro, groove, break, subida, pico— y esa forma PROMETE y CUMPLE: sube y llega, llega y se queda. El miedo de
 * cine hace lo contrario con la forma: promete y no cumple, o cumple cuando ya no se espera. Dos gestos, uno por
 * sección, colocados por la propia forma de la canción (no al azar: el azar ya lo ponen los vacíos de miedo-de-dark.js):
 *
 *   · EL FALSO FINAL. En el pico, cuando ya lleva dos bloques (o uno, si es corto), todo se para dos compases: batería,
 *     bajo, solista, acordes y hasta el colchón. Queda el aire —viento, lo que dejó el órgano— con el corazón y la
 *     campana, y parece que la canción ha acabado. Entonces vuelve el golpe entero, sobre el uno.
 *   · LA SUBIDA QUE SE ROMPE. A media subida, un compás se queda sin suelo. La tensión no se suelta: se cae, y la
 *     subida tiene que seguir desde ahí.
 *
 * Para el resto del motor son vacíos: MiedoDeDark.vacio los cuenta como tales (así la campana tañe y laten las
 * presencias) y MiedoDeDark.capaSuena, en el falso final, calla también el colchón.
 * Se cuelga de window.MiedoDeDark.forma (sin global nuevo). Vuelta atrás: MiedoDeDark.ajustes.gestosDeForma = false.
 * PENDIENTE DE OÍR.
 */
(function () {
  'use strict';

  const COMPASES_DEL_BLOQUE = 8;
  const COMPASES_QUE_SE_MIRAN = 64;
  const COMPASES_DEL_FALSO_FINAL = 2;
  const SUBIDA_MINIMA_PARA_ROMPERLA = 12;

  function faseDelCompas(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function' || compas < 0) return '';
    const fase = window.getAutoComposerPhaseAtBar(compas);
    return fase && fase.key ? String(fase.key) : '';
  }

  // MEMORIA POR PASO (12-21, cajas negras del 12-14 y 12-21: en dark el hilo principal se bloqueaba 250-500 ms en
  // cada compás y en ningún otro género). La puerta de la batería y la de las capas preguntan por el sitio en CADA
  // golpe de CADA pista, y cada respuesta recorre ~400 compases de la forma. Dentro de un mismo paso del secuenciador
  // la forma no cambia: se recuerda la respuesta hasta el paso siguiente (o hasta que cambie la canción o el género),
  // y aun así se comprueba que la fase del compás sigue siendo la recordada.
  let epocaDeLaMemoria = '';
  const sitiosRecordados = new Map();

  function epocaActual() {
    const estado = window.state || {};
    return [estado.playbackStepCounter, estado.autoComposerSongCounter, estado.autoComposerGenre, estado.autoComposerSongVariant].join('|');
  }

  /** La sección a la que pertenece el compás: { fase, posicion, largo, aparicion }. */
  function sitioEnLaSeccion(compas) {
    const epoca = epocaActual();
    if (epoca !== epocaDeLaMemoria) { sitiosRecordados.clear(); epocaDeLaMemoria = epoca; }
    const recordado = sitiosRecordados.get(compas);
    if (recordado && recordado.fase === faseDelCompas(compas)) return recordado;
    const sitio = sitioSinMemoria(compas);
    sitiosRecordados.set(compas, sitio);
    return sitio;
  }

  function sitioSinMemoria(compas) {
    const fase = faseDelCompas(compas);
    let primero = compas;
    while (compas - primero < COMPASES_QUE_SE_MIRAN && faseDelCompas(primero - 1) === fase) primero -= 1;
    let ultimo = compas;
    while (ultimo - compas < COMPASES_QUE_SE_MIRAN && faseDelCompas(ultimo + 1) === fase) ultimo += 1;
    // Cuántas veces ha sonado ya esta sección antes (0 = es la primera): el segundo pico no repite el primero (12-14).
    let aparicion = 0;
    for (let atras = primero - 1; atras > 0 && primero - atras < COMPASES_QUE_SE_MIRAN * 4; atras -= 1) {
      if (faseDelCompas(atras) === fase && faseDelCompas(atras - 1) !== fase) aparicion += 1;
    }
    return { fase, posicion: compas - primero, largo: ultimo - primero + 1, aparicion };
  }

  /** 'falso-final', 'subida-rota' o null para este compás de la canción. */
  function gesto(compas) {
    const ajustes = window.MiedoDeDark ? window.MiedoDeDark.ajustes : {};
    if (ajustes.gestosDeForma === false || !Number.isFinite(compas) || compas < 0) return null;
    const sitio = sitioEnLaSeccion(compas);
    if (sitio.fase === 'peak' && sitio.largo >= COMPASES_DEL_BLOQUE * 2) {
      // Al final del segundo bloque de ocho; si el pico solo tiene dos bloques, al final del primero.
      const finDelSilencio = sitio.largo >= COMPASES_DEL_BLOQUE * 3 ? COMPASES_DEL_BLOQUE * 2 : COMPASES_DEL_BLOQUE;
      if (sitio.posicion < finDelSilencio && sitio.posicion >= finDelSilencio - COMPASES_DEL_FALSO_FINAL) return 'falso-final';
    }
    if (sitio.fase === 'build' && sitio.largo >= SUBIDA_MINIMA_PARA_ROMPERLA
        && sitio.posicion === Math.floor(sitio.largo / 2) - 1) return 'subida-rota';
    return null;
  }

  // EL BAJO SE DESARROLLA CON LA FORMA (12-14, juez: «48 compases sin estrenar nada» en el bajo de ritual): el
  // contratiempo de techno (bass-idiomas-club.js) se ralea a dos golpes en la salida, y la segunda vuelta del pico y el
  // final galopan (la semicorchea antes del contratiempo). 'ralea', 'galopa' o null.
  function bajoDelSitio(compas) {
    if (!Number.isFinite(compas) || compas < 0) return null;
    const sitio = sitioEnLaSeccion(compas);
    if (sitio.fase === 'outro') return 'ralea';
    return sitio.fase === 'final' || (sitio.fase === 'peak' && sitio.aparicion > 0) ? 'galopa' : null;
  }

  if (window.MiedoDeDark) window.MiedoDeDark.forma = { gesto, sitioEnLaSeccion, bajoDelSitio };
})();
