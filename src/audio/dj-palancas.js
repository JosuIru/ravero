/**
 * PALANCAS DE DJ — los gestos de mano que hace quien pincha, no los que hace quien compone.
 * ============================================================================
 * Un DJ no solo elige qué suena: MUEVE cosas mientras suena. Y el gesto más reconocible
 * de todos no es el scratch, es el KILL DE GRAVES: en el compás anterior al drop se cae
 * el bajo, la pista se queda flotando en medios y agudos, y cuando vuelve de golpe la
 * sensación de peso es el doble. Es gratis de hacer y es la mitad de la emoción de una
 * sesión.
 *
 * Auditado antes de escribir esto (07-27): el motor tenía 20 de 22 efectos de producción
 * cableados, pero de gestos de PLATO no tenía ninguno — lo que en el código se llamaba
 * "scratch" es el rasgueo percusivo de la guitarra funk. Y de la lista de gestos de DJ,
 * las palancas son las únicas que NO necesitan manipular el búfer de audio (a diferencia
 * del scratch, el backspin y el tape stop, que sí), así que son las primeras: mucho
 * efecto, coste casi nulo.
 *
 * CÓMO. Se automatiza `sidechainGain` de los canales, que es el nodo que el grafo ya
 * dedica a automatización rítmica de ganancia — no el volumen del canal, que tiene
 * cuatro escritores peleándose y donde escribir es meterse en una guerra. Todo se
 * programa contra el reloj del CONTEXTO y se restaura solo, así que funciona igual en
 * directo y en el render offline de la radio.
 *
 * COORDINACIÓN. production-fx.js usa el MISMO nodo para su trance gate. Si los dos
 * escriben a la vez, el último gana y el gesto se pierde a medias, así que se publica
 * una ventana de ocupación (`window.__djPalancaHasta`) que ambos respetan.
 *
 * Knobs: window.DJ_PALANCAS = false · DJ_PALANCA_KILL / _CUT = false
 */
(function () {
  'use strict';

  // Dónde tiene sentido cada gesto. El kill de graves es de música de club: en un
  // cuarteto de cuerda no hay "drop" ni bajo que quitar, y haría el ridículo.
  const GENEROS_KILL = /^(techno|hardtechno|minimal|techhouse|house|deephouse|trance|psytrance|goa|acid|edm|industrial|dubstep|drumandbass|jungle|breakbeat|dark|gabber|hardcore|trap|drill|hiphop|reggaeton|dub|reggae|asiandub|synthwave)$/;
  // El corte rítmico con el fader es más urbano y más dub: cierra frase troceando.
  const GENEROS_CUT = /^(dub|reggae|asiandub|dubstep|drumandbass|jungle|breakbeat|techno|hardtechno|industrial|trap|drill|hiphop|raggamuffin)$/;

  // Canales que se llevan el kill: los que viven en el grave. El kick NO entra — si se
  // va también el bombo, no es un kill de graves, es un silencio, y el efecto se pierde
  // (la gracia es que el ritmo siga mientras el peso desaparece).
  // + bass_mid (2026-10-08): en techno, hardtechno e industrial el bajo real es bass_synth + bass_mid.
  const CANALES_GRAVES = ['bass', 'bass_synth', 'bass_mid', 'sub', '808'];

  let ultimoCompas = -1;
  let ocupadoHasta = -1;

  // EL KILL NO ENCONTRABA AL BAJO (2026-10-08): `window.channels` solo tiene los cinco canales del
  // mezclador (kick, snare, hihat, bass, clap); bass_synth y bass_mid suenan por el sinte de instrumento
  // y viven en los canales melódicos. En los géneros de club el kill de graves nunca quitaba nada.
  function canal(nombre) {
    const delMezclador = window.channels && window.channels[nombre];
    if (delMezclador) return delMezclador;
    try {
      const melodicos = typeof window.canalesMelodicosActivos === 'function' ? window.canalesMelodicosActivos() : null;
      return (melodicos && melodicos[nombre]) || null;
    } catch (_e) { return null; }
  }

  /** ¿Hay otro efecto usando ya el sidechainGain en esta ventana? */
  function libre(compas) {
    const gateHasta = Number(window.__productionGateHasta);
    if (Number.isFinite(gateHasta) && compas <= gateHasta) return false;
    return compas > ocupadoHasta;
  }

  /**
   * KILL DE GRAVES: el bajo se va durante `compases` y vuelve DE GOLPE.
   * La caída es rápida pero no instantánea (30 ms) para que no chasquee; el retorno sí
   * es seco, porque ese golpe de peso al volver es justo el efecto que se busca.
   */
  function quitarGraves(ctx, desde, duracionCompas, compases) {
    let aplicado = 0;
    for (const nombre of CANALES_GRAVES) {
      const ch = canal(nombre);
      const param = ch && ch.sidechainGain && ch.sidechainGain.gain;
      if (!param) continue;
      try {
        const hasta = desde + duracionCompas * compases;
        param.cancelScheduledValues(desde);
        param.setValueAtTime(param.value, desde);
        param.linearRampToValueAtTime(0.04, desde + 0.03);
        param.setValueAtTime(0.04, hasta - 0.01);
        param.linearRampToValueAtTime(1, hasta);   // vuelve entero, y de golpe
        aplicado += 1;
      } catch (e) { window.RedDeFallos?.avisar(e, "canal sin grafo completo"); }
    }
    return aplicado;
  }

  /**
   * CORTE RÍTMICO: el fader troceando el compás de cierre de frase. A diferencia del
   * trance gate (que trocea TODO el compás a una división fija), esto son dos o tres
   * cortes sueltos: se parece más a una mano que a una máquina.
   */
  function corteDeFader(ctx, desde, duracionPaso, pasosPorCompas, semilla) {
    const ch = canal('instrument') || canal('lead') || canal('chords');
    const param = ch && ch.sidechainGain && ch.sidechainGain.gain;
    if (!param) return false;
    // Posiciones de corte: siempre en la segunda mitad del compás (donde cierra la
    // frase) y variando con la semilla para que no caiga siempre en el mismo sitio.
    const posibles = [[8, 10], [10, 12], [8, 11, 14], [12, 14]];
    const cortes = posibles[semilla % posibles.length];
    try {
      param.cancelScheduledValues(desde);
      for (const paso of cortes) {
        const t = desde + paso * duracionPaso;
        param.setValueAtTime(1, t);
        param.linearRampToValueAtTime(0.05, t + duracionPaso * 0.18);
        param.setValueAtTime(0.05, t + duracionPaso * 0.55);
        param.linearRampToValueAtTime(1, t + duracionPaso * 0.75);
      }
      param.setValueAtTime(1, desde + pasosPorCompas * duracionPaso);
      return true;
    } catch (e) { return false; }
  }

  // LA SUBIDA SE VACÍA DE GRAVES (2026-11-11). En hard techno, gabber, hardcore e industrial la subida dura de 24 a 56
  // compases y sonaba igual que el groove: medido en un render de 160 s, dos minutos con el nivel a ±1 dB y el crest a
  // ±1. El crescendo de fuerza que el motor ya hace ahí (apply-macro-structure) no se oye porque el máster de estos
  // géneros va pegado al limitador, y añadir golpes tampoco (probado el 11-10: +1 dB). Con el máster lleno lo que se oye
  // es QUITAR: en los últimos compases de la subida el paso alto de cabeza del máster sube de su sitio a ~160 Hz —el
  // gesto de la mano en el filtro—, el bombo y el bajo se quedan sin peso y el limitador suelta los medios. Al salir
  // de la subida vuelve de golpe: lo que entra después (el break y, tras él, el pico) tiene de dónde caer.
  // El nodo tiene otro escritor de fondo (aplicarSubsonicoDelGenero, mastering-chain): mientras dura el barrido se
  // aparta preguntando `window.__djPalancasTablas.barridoDeGravesActivo()`.
  const GENEROS_DEL_BARRIDO = /^(hardtechno|gabber|hardcore|industrial)$/;
  const COMPASES_DEL_BARRIDO = 8;
  const TECHO_DEL_BARRIDO_HZ = 160;
  let barrido = { activo: false, hzDeAntes: 45 };

  function faseEn(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return '';
    const fase = window.getAutoComposerPhaseAtBar(compas);
    return fase && fase.key ? String(fase.key) : '';
  }

  /** Cuántos compases de subida quedan DESPUÉS de este (0 = es el último); -1 si no estamos en una subida. */
  function compasesDeSubidaQueQuedan(compas) {
    if (faseEn(compas) !== 'build') return -1;
    let quedan = 0;
    while (quedan <= COMPASES_DEL_BARRIDO && faseEn(compas + quedan + 1) === 'build') quedan += 1;
    return quedan;
  }

  function barrerGravesEnLaSubida(ctx, compas, genero, duracionCompas) {
    const filtro = window.masterHighpassNode;
    if (!filtro || !filtro.frequency) return;
    const quedan = GENEROS_DEL_BARRIDO.test(genero) ? compasesDeSubidaQueQuedan(compas) : -1;
    const ahora = ctx.currentTime;
    if (quedan >= 0 && quedan < COMPASES_DEL_BARRIDO) {
      if (!barrido.activo) barrido = { activo: true, hzDeAntes: Number(filtro.frequency.value) > 0 ? Number(filtro.frequency.value) : 45 };
      if (barrido.hzDeAntes >= TECHO_DEL_BARRIDO_HZ) return;   // ya está más alto (un gesto del mando): no se toca
      // Escalera geométrica: cada compás multiplica el corte, y dentro del compás sube en rampa.
      const avance = (COMPASES_DEL_BARRIDO - quedan) / COMPASES_DEL_BARRIDO;          // 1/8 … 1
      const destino = barrido.hzDeAntes * Math.pow(TECHO_DEL_BARRIDO_HZ / barrido.hzDeAntes, avance);
      try {
        filtro.frequency.cancelScheduledValues(ahora);
        filtro.frequency.setValueAtTime(Math.max(20, Number(filtro.frequency.value) || barrido.hzDeAntes), ahora);
        filtro.frequency.exponentialRampToValueAtTime(destino, ahora + duracionCompas);
      } catch (e) { window.RedDeFallos?.avisar(e, 'barrido de graves en la subida'); }
    } else if (barrido.activo) {
      // Fuera de la subida: el peso vuelve de golpe (30 ms, sin chasquido).
      try {
        filtro.frequency.cancelScheduledValues(ahora);
        filtro.frequency.setValueAtTime(Math.max(20, Number(filtro.frequency.value) || TECHO_DEL_BARRIDO_HZ), ahora);
        filtro.frequency.exponentialRampToValueAtTime(barrido.hzDeAntes, ahora + 0.03);
      } catch (e) { window.RedDeFallos?.avisar(e, 'barrido de graves: vuelta'); }
      barrido = { activo: false, hzDeAntes: barrido.hzDeAntes };
    }
  }

  /** Tick por compás. Lo llama run-bar-maintenance. */
  function ensureDjPalancas(currentBar) {
    const ctx = window.audioCtx;
    const estado = window.state;
    // Si el compositor se apaga a media subida, el filtro no se queda arriba.
    if (ctx && barrido.activo && (!estado || !estado.autoComposerEnabled)) barrerGravesEnLaSubida(ctx, -1, '', 1);
    if (!ctx || !estado || !estado.autoComposerEnabled) return;
    const compas = Math.round(Number(currentBar) || 0);
    if (compas === ultimoCompas) return;
    if (compas < ultimoCompas) ocupadoHasta = -1;   // parar y volver a empezar: el tope es de otra sesión
    ultimoCompas = compas;

    const genero = String(estado.autoComposerGenre || '').toLowerCase();
    const fase = String(estado.autoComposerMacroPhase || '').toLowerCase();
    const duracionPaso = (typeof window.stepDuration === 'function' && Number(window.stepDuration()) > 0)
      ? Number(window.stepDuration()) : 0.125;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const duracionCompas = duracionPaso * pasosPorCompas;
    const ahora = ctx.currentTime + 0.03;
    const dado = ((compas * 2654435761) >>> 0) % 100;
    barrerGravesEnLaSubida(ctx, compas, genero, duracionCompas);

    // KILL DE GRAVES — en el ÚLTIMO compás antes de que cambie la fase hacia el drop.
    // Se ancla al compás 7 de cada 8 (el de cierre de frase) para que caiga donde el
    // oyente ya espera un cambio, que es lo que lo hace legible como gesto y no como fallo.
    // Igual que production-fx: la decisión de QUÉ gesto toca la lleva el director, no un
    // dado propio. Con el director apagado, fxDirectorPermite devuelve true y vuelve el
    // comportamiento anterior.
    const permite = (g) => (typeof window.fxDirectorPermite !== 'function' || window.fxDirectorPermite(g));
    if (GENEROS_KILL.test(genero)
        && permite('kill') && libre(compas)) {
      const compases = dado < 15 ? 2 : 1;   // a veces dos compases: se hace más largo el vacío
      if (quitarGraves(ctx, ahora, duracionCompas, compases)) {
        ocupadoHasta = compas + compases;
        window.__djPalancaHasta = ocupadoHasta;
      }
    }

    // CORTE DE FADER — cierre de frase, y menos a menudo que el kill para que no canse.
    if (GENEROS_CUT.test(genero)
        && permite('corte') && libre(compas)) {
      if (corteDeFader(ctx, ahora, duracionPaso, pasosPorCompas, dado)) {
        ocupadoHasta = compas;
        window.__djPalancaHasta = ocupadoHasta;
      }
    }
  }

  window.ensureDjPalancas = ensureDjPalancas;
  window.__djPalancasTablas = { GENEROS_KILL, GENEROS_CUT, CANALES_GRAVES, barridoDeGravesActivo: () => barrido.activo };
})();
