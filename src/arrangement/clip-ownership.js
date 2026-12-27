/**
 * PROPIEDAD DE UN CLIP — separar GENERAR de POSEER.
 *
 * EL PROBLEMA QUE RESUELVE. `clip.__autoDjManaged` respondía a DOS preguntas
 * incompatibles con un solo booleano:
 *
 *   1. "¿Puede el motor reescribir esto?"  → lo consultan refresh-managed-clip-midi,
 *      ensure-arrangement-seed y el fallback de clip vigente.
 *   2. "¿Es material del motor, o sea desechable?" → lo consultan la limpieza del
 *      arrangement y la poda por cambio de género.
 *
 * Mientras todo el material era efímero las dos preguntas tenían la misma respuesta.
 * En cuanto el usuario puede QUEDARSE con un tramo del directo, dejan de tenerla: un
 * clip capturado sigue siendo material nacido del motor (pregunta 2 = sí) pero ya no
 * se puede pisar (pregunta 1 = no). Con un solo flag, quitarlo al capturar salvaba el
 * clip del refresh y a la vez lo hacía invisible a la poda de género — o sea, sonando
 * encima del género siguiente. Y dejarlo puesto lo condenaba a ser reescrito.
 *
 * LA SEPARACIÓN:
 *   - `clip.origin`    — quién lo engendró: 'autodj' o ausente (mano del usuario).
 *   - `clip.editState` — quién manda ahora:
 *       'live'        el motor lo reescribe a su antojo (el directo)
 *       'captured'    nacido del motor, ya editable; el motor no lo toca
 *       'locked'      el usuario lo protegió explícitamente
 *       'regenerable' el usuario permite rehacerlo, pero solo cuando lo pida
 *
 * `__autoDjManaged` se conserva como marca de ORIGEN (pregunta 2) por compatibilidad
 * con los proyectos ya guardados, que no llevan `origin`. Nadie debería volver a
 * leerlo directamente: para eso están los dos predicados de aquí abajo, que dicen en
 * su nombre cuál de las dos preguntas están haciendo.
 *
 * COSTE: se llaman por paso y por pista en el hot path del scheduler, así que son
 * lecturas de propiedades planas y nada más.
 */
(function() {
  'use strict';

  const ORIGEN_AUTODJ = 'autodj';
  const ESTADOS_VALIDOS = new Set(['live', 'captured', 'locked', 'regenerable']);

  /** Estado de edición, con 'live' como valor por defecto para los clips antiguos. */
  function estadoDeEdicion(clip) {
    const estado = clip && clip.editState;
    return ESTADOS_VALIDOS.has(estado) ? estado : 'live';
  }

  /** ¿Nació del motor? (pregunta 2: material del motor, aunque ya sea del usuario) */
  function esClipDelMotor(clip) {
    if (!clip) return false;
    return clip.origin === ORIGEN_AUTODJ || clip.__autoDjManaged === true;
  }

  /** ¿Puede el motor reescribirlo ahora mismo? (pregunta 1) */
  function esClipReescribiblePorElMotor(clip) {
    return esClipDelMotor(clip) && estadoDeEdicion(clip) === 'live';
  }

  /** ¿Es material que el usuario ha hecho suyo y no se puede tirar ni pisar? */
  function esClipDelUsuario(clip) {
    if (!clip) return false;
    if (!esClipDelMotor(clip)) return true; // dibujado a mano
    return estadoDeEdicion(clip) !== 'live';
  }

  /** Sella un clip recién sembrado por el AutoDJ. */
  function marcarComoDelMotor(clip) {
    if (!clip) return clip;
    clip.origin = ORIGEN_AUTODJ;
    clip.editState = 'live';
    clip.__autoDjManaged = true;
    return clip;
  }

  /**
   * Pasa un clip a estado editable. NO clona su midiClip: eso es trabajo de la
   * captura (el midiClip vivo es justo el que el refresh reescribe, así que
   * marcarlo sin clonarlo salva el clip y pierde las notas).
   */
  function marcarComoCapturado(clip) {
    if (!clip) return clip;
    clip.origin = ORIGEN_AUTODJ;
    clip.editState = 'captured';
    return clip;
  }

  function marcarComoBloqueado(clip) {
    if (!clip) return clip;
    clip.editState = 'locked';
    return clip;
  }

  /**
   * Un clip 'live' que el usuario acaba de editar deja de ser del motor: si no,
   * el siguiente refresh se lleva su edición por delante sin avisar.
   */
  function degradarAEditadoPorElUsuario(clip) {
    if (!clip || !esClipReescribiblePorElMotor(clip)) return false;
    marcarComoCapturado(clip);
    return true;
  }

  /**
   * El usuario acaba de editar las notas de un midiClip: si el clip de arrangement que
   * lo usa todavía era del directo, deja de serlo AQUÍ Y PARA SIEMPRE.
   *
   * Ya existía un sello de edición manual (`__edicionManual`, piano-roll-subsystem) que
   * el refresh respeta, pero CADUCA al cambiar de canción o de género — se diseñó cuando
   * todo el material era efímero y un clip reciclado servía a música distinta. Con la
   * captura eso ya no vale: quien edita una línea de bajo espera que siga siendo suya
   * dentro de diez minutos. El clip capturado suena solo en su rango (el fallback de
   * clip vigente quedó restringido a los reescribibles), así que quedarse no significa
   * arrastrarse al género siguiente.
   */
  function degradarPorEdicionDeMidiClip(midiClipId) {
    const id = String(midiClipId || '').trim();
    if (!id) return null;
    const clips = Array.isArray(window.arrangementState?.clips) ? window.arrangementState.clips : [];
    for (const clip of clips) {
      if (String(clip?.midiClipId || '') !== id) continue;
      if (!esClipReescribiblePorElMotor(clip)) return null; // ya era del usuario
      marcarComoCapturado(clip);
      return clip;
    }
    return null;
  }

  window.ClipOwnership = {
    ORIGEN_AUTODJ,
    estadoDeEdicion,
    esClipDelMotor,
    esClipReescribiblePorElMotor,
    esClipDelUsuario,
    marcarComoDelMotor,
    marcarComoCapturado,
    marcarComoBloqueado,
    degradarAEditadoPorElUsuario,
    degradarPorEdicionDeMidiClip,
  };

  // Atajos globales: los consumidores viven en el hot path y una indirección por
  // objeto en cada paso × pista no se paga por gusto.
  window.esClipDelMotor = esClipDelMotor;
  window.esClipReescribiblePorElMotor = esClipReescribiblePorElMotor;

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[ClipOwnership] cargado');
})();
