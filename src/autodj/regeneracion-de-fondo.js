/**
 * REGENERACIÓN DE FONDO — las regeneraciones de clips que aún no suenan, fuera del tick del reloj.
 *
 * El compositor (runAutoComposerBar) corre DENTRO del tick del planificador, y mientras regenera
 * no se programan notas. Aquí se encargan esas regeneraciones a una cola que se vacía entre ticks.
 * Lo usan run-bar-maintenance.js, ensure-arrangement-seed.js y el cambio de escala
 * (pattern-system-subsystem.js). Medir: `npm run eval:reloj -- --perfil` (A/B: --sin-fondo).
 */
(function() {
  'use strict';

  // REGENERAR DE FONDO, NO DENTRO DEL RELOJ (2026-09-29, medido con `npm run eval:reloj --perfil`).
  // El mantenimiento (run-bar-maintenance.js) corre dentro de runAutoComposerBar, y ese dentro del tick del planificador
  // (paso 15): mientras regenera, el hilo no programa notas. El reloj solo lleva ~180 ms de audio
  // por delante, así que un compás de 300 ms a 1,1 s (cambio de género, golpe de modulación)
  // = notas tarde, ráfagas y parones. El 77 % de ese tiempo era el mantenimiento regenerando clips que
  // NO suenan todavía (refreshAutoDjManagedClipMidi). Ahora esas regeneraciones se encargan a una
  // cola que se vacía entre ticks, a trozos (~8 ms), y solo con audio de sobra programado por
  // delante. Lo que suena en los dos compases siguientes se sigue haciendo en el acto.
  // Síncrono como antes: sin transporte en vivo (radio offline, sondas, golden) o con el knob
  // window.MANTENIMIENTO_DE_FONDO = false. Con la pestaña oculta la cola sigue (la pestaña suena y
  // Chrome no frena sus temporizadores; y si los frenara, hacerLoQueNoPuedeEsperar cubre lo urgente).
  const colaDeRegeneraciones = new Map(); // clip → { vence: compás en que suena, tarea, aunqueSuene }
  let vaciadoProgramado = null;
  const PRESUPUESTO_POR_TROZO_MS = 8;
  const MARGEN_MINIMO_DE_AUDIO_S = 0.09;

  function regenerarDeFondoEstaActivo() {
    if (window.MANTENIMIENTO_DE_FONDO === false) return false;
    if (window.__RADIO_RENDER_OFFLINE === true || window.__exportOfflineEnCurso === true) return false;
    // «En vivo» es el planificador corriendo (state.timerId, transport-timer.js), no `playing`:
    // Motor.componer (Node, composer.html) y el arnés ponen playing = true con reloj virtual, donde
    // ningún setTimeout llega a dispararse — de 390 regeneraciones encargadas se hacían 58 y la
    // canción salía distinta (2026-10-01).
    return Boolean(window.state && window.state.playing && window.state.timerId && window.audioCtx);
  }

  function compasQueSuena() {
    return Math.floor((Number(window.state?.playbackStepCounter) || 0) / (window.STEPS || 16));
  }

  function elClipSuenaAhora(clip) {
    const compasSonando = compasQueSuena();
    const inicio = Number(clip.startBar) || 0;
    return compasSonando >= inicio && compasSonando < inicio + Math.max(1, Math.round(Number(clip.durationBars) || 1));
  }

  /** Entre el encargo y ahora el clip pudo borrarse (poda, reroll) o empezar a sonar. Un relleno
   *  de un clip VACÍO se hace aunque ya suene: vacío es silencio. */
  function sigueHaciendoFalta(clip, encargo) {
    if (!window.arrangementState?.clips?.includes(clip)) return false;
    return encargo.aunqueSuene || !elClipSuenaAhora(clip);
  }

  function vaciarUnTrozo() {
    vaciadoProgramado = null;
    if (!colaDeRegeneraciones.size) return;
    if (!regenerarDeFondoEstaActivo()) {
      colaDeRegeneraciones.clear(); // parado o en segundo plano: el siguiente tick las vuelve a elegir
      return;
    }
    const estado = window.state;
    const inicioDelTrozo = performance.now();
    const pendientes = [...colaDeRegeneraciones.entries()].sort((a, b) => a[1].vence - b[1].vence);
    for (const [clip, encargo] of pendientes) {
      // Solo con colchón: el audio ya programado tiene que aguantar lo que tarde esta regeneración.
      const audioPorDelante = Number(estado.nextNoteTime) - window.audioCtx.currentTime;
      if (!(audioPorDelante > MARGEN_MINIMO_DE_AUDIO_S)) break;
      if (performance.now() - inicioDelTrozo > PRESUPUESTO_POR_TROZO_MS) break;
      colaDeRegeneraciones.delete(clip);
      if (!sigueHaciendoFalta(clip, encargo)) continue;
      // SEMILLA POR TAREA (plan de sesiones S1, 2026-10-13): la cola corre cuando hay hueco, y cada aparato
      // la vacía en otro momento del azar del compás: los stabs de house y las semillas melódicas salían
      // distintos con la misma semilla de sesión (5 de 61 compases). Cada tarea tira de su propio azar.
      window.SemillaDeSesion?.sembrarPara?.('regeneracion', String(clip.trackId || clip.id || ''), Number(clip.startBar) || 0, encargo.vence);
      try { encargo.tarea(); } catch (e) { window.RedDeFallos?.avisar(e, 'regeneracionDeFondo'); }
    }
    // Espera corta: el siguiente trozo, en cuanto el planificador haya vuelto a llenar el colchón.
    if (colaDeRegeneraciones.size) vaciadoProgramado = setTimeout(vaciarUnTrozo, 12);
  }

  /**
   * Regenera `clip` ahora o de fondo. `compasesHastaQueSuene` ≤ 1 → ahora (el compás siguiente no
   * puede esperar a la cola). La tarea lee el estado AL EJECUTARSE: tónica y género del momento.
   */
  function regenerarClip(clip, compasesHastaQueSuene, tarea, { aunqueSuene = false } = {}) {
    if (compasesHastaQueSuene <= 1 || !regenerarDeFondoEstaActivo()) {
      tarea();
      return;
    }
    colaDeRegeneraciones.set(clip, { vence: compasQueSuena() + Math.min(64, compasesHastaQueSuene), tarea, aunqueSuene });
    if (!vaciadoProgramado) vaciadoProgramado = setTimeout(vaciarUnTrozo, 0);
  }

  /**
   * Para quien regenera FUERA de este archivo (la siembra, el cambio de escala): la distancia sale
   * del compás que suena. Lo que ya pasó y no vuelve cuenta como lejano (se hace de fondo).
   */
  function regenerarClipDeFondo(clip, tarea, opciones = {}) {
    if (!clip) return;
    const inicio = Number(clip.startBar) || 0;
    const compasSonando = compasQueSuena();
    const distancia = elClipSuenaAhora(clip) ? 0 : (inicio > compasSonando ? inicio - compasSonando : 64);
    regenerarClip(clip, distancia, tarea, opciones);
  }

  /**
   * Lo encargado que suena dentro de dos compases no puede seguir esperando: se hace ahora. Dos y
   * no uno porque bajo estrés el compositor corre cada DOS compases (run-sequencer-step.js).
   */
  function hacerLoQueNoPuedeEsperar() {
    const limite = compasQueSuena() + 2;
    for (const [clip, encargo] of [...colaDeRegeneraciones.entries()]) {
      if (encargo.vence > limite) continue;
      colaDeRegeneraciones.delete(clip);
      if (!sigueHaciendoFalta(clip, encargo)) continue;
      // SEMILLA POR TAREA (plan de sesiones S1, 2026-10-13): la cola corre cuando hay hueco, y cada aparato
      // la vacía en otro momento del azar del compás: los stabs de house y las semillas melódicas salían
      // distintos con la misma semilla de sesión (5 de 61 compases). Cada tarea tira de su propio azar.
      window.SemillaDeSesion?.sembrarPara?.('regeneracion', String(clip.trackId || clip.id || ''), Number(clip.startBar) || 0, encargo.vence);
      try { encargo.tarea(); } catch (e) { window.RedDeFallos?.avisar(e, 'regeneracionDeFondo'); }
    }
  }

  window.RegeneracionDeFondo = {
    regenerar: regenerarClip,
    regenerarSegunElCompas: regenerarClipDeFondo,
    hacerLoQueNoPuedeEsperar,
    estaActiva: regenerarDeFondoEstaActivo,
    /** ¿Tiene este clip un relleno en cola? (quien revisa clips vacíos no debe rehacer lo que ya viene en camino) */
    estaEncargado: (clip) => colaDeRegeneraciones.has(clip),
  };
})();
