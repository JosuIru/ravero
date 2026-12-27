/**
 * MOTIVO DE LA SESIÓN — que algo VUELVA (defecto nº 1 de la crítica género a género).
 * ============================================================================
 * EL DEFECTO. De los seis transversales de docs/CRITICA-GENERO-A-GENERO-2026-09-08.md, el
 * primero es "nada vuelve". Dentro de una canción ya vuelve el tema (song-theme, la partitura
 * de 8 compases). Entre canciones no volvía nada: la sesión era una lista de piezas buenas y
 * ajenas entre sí. Lo que separa un set memorable de un generador es que a los veinte minutos
 * reconoces algo que ya oíste, cambiado.
 *
 * LO QUE YA HABÍA, Y POR QUÉ NO BASTABA. song-theme guarda las últimas 10 canciones en
 * `__songThemeHistory` y su intro cita la cabeza del tema de la canción ANTERIOR. Eso es una
 * CADENA (cada una cita a su vecina) y se comporta como el juego del teléfono: a la cuarta
 * canción no queda nada del principio, y nunca vuelve algo de hace media hora. Aquí se adopta
 * UN motivo como el de la sesión y se le hace volver periódicamente — que es lo que hace un DJ
 * cuando retoma el tema de la noche, y lo que hace una sinfonía con su motivo cíclico.
 *
 * CÓMO VUELVE (no repetido: transformado). Cada 3 canciones toca retorno, y la transformación
 * crece con la distancia, porque un motivo que vuelve idéntico cansa y uno irreconocible no
 * vuelve:
 *   1er retorno  ·  literal, más notas (se está plantando la semilla)
 *   2º retorno   ·  aumentación: el mismo dibujo al doble de valores (más solemne)
 *   3er retorno  ·  inversión: los intervalos al revés (se reconoce el contorno, no la melodía)
 *   4º retorno   ·  retrógrado: de atrás adelante
 * y a partir de ahí rota. El motivo se reafirma en cada retorno, así que la sesión larga no lo
 * pierde. En las canciones que NO son de retorno se sigue citando a la anterior, como hasta
 * ahora: la cadena no se toca, solo se le añade la obra por encima.
 *
 * NO GENERA NOTAS: elige QUÉ tema cita la intro temática de song-theme, que ya sabe cuantizar a
 * la escala viva y colocarlo. Un solo punto de enganche, y toda la maquinaria probada intacta.
 *
 * Knobs: window.MOTIVO_DE_SESION = false · MOTIVO_CADA (canciones entre retornos, def 3).
 * Diagnóstico: window.MotivoDeLaSesion.estado().
 */
(function () {
  'use strict';

  const TRANSFORMACIONES = ['literal', 'aumentacion', 'inversion', 'retrogrado'];
  let motivo = null;            // { deltas, startsRel, dursSteps, genero, cancion }
  let cancionAdopcion = 0;
  let retornos = 0;
  let ultimoRetornoEnCancion = -1;
  const contadores = { retornos: 0, porTransformacion: {} };

  function cancionActual() {
    return Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  }

  function esUsable(tema) {
    return !!tema && Array.isArray(tema.deltas) && Array.isArray(tema.startsRel)
      && tema.startsRel.length >= 3;
  }

  /** Adopta el motivo de la sesión la primera vez que hay un tema con cuerpo. Con `forzar` (el motivo que
   *  tocó el oyente) pisa al que hubiera: lo que el oyente aporta es lo que la noche debe recordar. */
  function adoptar(tema, opciones = {}) {
    if (window.MOTIVO_DE_SESION === false || !esUsable(tema)) return false;
    if (motivo && !opciones.forzar) return false;
    if (opciones.forzar) { retornos = 0; ultimoRetornoEnCancion = -1; }
    motivo = {
      deltas: tema.deltas.slice(),
      startsRel: tema.startsRel.slice(),
      dursSteps: Array.isArray(tema.dursSteps) ? tema.dursSteps.slice() : [],
      genero: String((window.state || {}).autoComposerGenre || ''),
    };
    cancionAdopcion = cancionActual();
    return true;
  }

  /** Olvida el motivo (al parar la sesión o al empezar una nueva noche). */
  function soltar() { motivo = null; retornos = 0; ultimoRetornoEnCancion = -1; }

  function transformar(base, comoSea) {
    const deltas = base.deltas.slice();
    const startsRel = base.startsRel.slice();
    const dursSteps = base.dursSteps.slice();
    if (comoSea === 'aumentacion') {
      // El mismo dibujo al doble de valores: se reconoce igual pero pesa más. Se recorta a las
      // cuatro primeras notas para que el doble de duración siga cabiendo en el compás.
      const n = Math.min(4, startsRel.length);
      const base0 = startsRel[0];
      return {
        deltas: deltas.slice(0, Math.max(1, n - 1)),
        startsRel: startsRel.slice(0, n).map((s) => base0 + (s - base0) * 2),
        dursSteps: dursSteps.slice(0, n).map((d) => Math.max(2, (Number(d) || 2) * 2)),
      };
    }
    if (comoSea === 'inversion') {
      // Los intervalos al revés: lo que subía baja. Sobrevive el CONTORNO, que es lo que de
      // verdad se reconoce de un motivo, no las alturas.
      return { deltas: deltas.map((d) => -(Number(d) || 0)), startsRel, dursSteps };
    }
    if (comoSea === 'retrogrado') {
      const invertidos = deltas.slice().reverse().map((d) => -(Number(d) || 0));
      return { deltas: invertidos, startsRel, dursSteps: dursSteps.slice().reverse() };
    }
    return { deltas, startsRel, dursSteps };
  }

  /** ¿Le toca retorno a esta canción? Cada MOTIVO_CADA canciones desde la adopción. */
  function tocaRetorno(cancion) {
    if (!motivo || window.MOTIVO_DE_SESION === false) return false;
    const cada = Math.max(2, Math.round(Number(window.MOTIVO_CADA) || 3));
    const transcurridas = cancion - cancionAdopcion;
    if (transcurridas < cada) return false;
    return transcurridas % cada === 0;
  }

  /**
   * Qué tema debe citar la intro de esta canción. Devuelve null para que song-theme siga con su
   * comportamiento de siempre (citar a la canción anterior).
   * `historial` es window.__songThemeHistory.
   */
  function temaACitar(historial) {
    if (window.MOTIVO_DE_SESION === false) return null;
    const cancion = cancionActual();
    // La adopción se hace desde el historial: el primer tema completo de la sesión.
    if (!motivo && Array.isArray(historial) && historial.length) {
      adoptar(historial[0] && historial[0].tema);
    }
    if (!tocaRetorno(cancion) || cancion === ultimoRetornoEnCancion) return null;
    // El motivo NO entra donde suena a postre (misma queja de los pasteles): si el motivo de la
    // noche se adoptó en un género melódico y ahora suena un techno, citarlo en su intro mete una
    // tonada dulce en un sitio que vive de la máquina. El motivo espera a volver a su mundo.
    if (window.CaracterDeGenero
        && !window.CaracterDeGenero.seLlevanBien((window.state || {}).autoComposerGenre, motivo.genero)) {
      return null;
    }
    ultimoRetornoEnCancion = cancion;
    const comoSea = TRANSFORMACIONES[retornos % TRANSFORMACIONES.length];
    retornos += 1;
    contadores.retornos += 1;
    contadores.porTransformacion[comoSea] = (contadores.porTransformacion[comoSea] || 0) + 1;
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('motivo:' + comoSea, 'motivo-de-la-sesion', 'lead'); }
    catch (e) { window.RedDeFallos?.avisar(e, 'MotivoDeLaSesion.traza'); }
    // El retorno se oye MÁS que una cita cualquiera: cinco notas en vez de tres. Es el momento
    // en el que el oyente tiene que reconocer algo, no un guiño escondido.
    return { tema: transformar(motivo, comoSea), notas: 5, transformacion: comoSea };
  }

  function estado() {
    const cancion = cancionActual();
    return Object.assign({
      activo: window.MOTIVO_DE_SESION !== false,
      adoptado: !!motivo,
      generoDelMotivo: motivo ? motivo.genero : null,
      cancionesDesdeAdopcion: motivo ? cancion - cancionAdopcion : 0,
      proximaTransformacion: TRANSFORMACIONES[retornos % TRANSFORMACIONES.length],
      tocaAhora: tocaRetorno(cancion),
    }, contadores);
  }

  function resumen() {
    if (!motivo) return null;
    const e = estado();
    return 'motivo de sesión · ' + e.generoDelMotivo + ' · ' + contadores.retornos + ' retorno(s)'
      + ' · siguiente: ' + e.proximaTransformacion;
  }

  window.MotivoDeLaSesion = { temaACitar, adoptar, soltar, estado, resumen, transformar };
})();
