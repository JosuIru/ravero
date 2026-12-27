/**
 * SETTER CANÓNICO de channels[x].volume — DUEÑO ÚNICO (arbitraje 2026-07-08).
 * Nadie escribe state.channels[x].volume fuera de aquí en runtime: sincroniza
 * estado + nodo Web Audio + sistema unificado (trackAudioChannels) + UI en un
 * solo punto. Vigilado por scripts/audit/check-state-writers.js.
 *
 * opts.smoothSec: rampa setTargetAtTime para escrituras periódicas (lazos de
 * auto-mezcla, UI arrastrando el fader) — sin rampa un lazo por compás haría
 * zipper/clicks. Sin opts = asignación inmediata (comportamiento histórico).
 *
 * opts.userTouched: la escritura viene de un GESTO del usuario (fader del mixer,
 * slider de pista, quick mix). Deja un sello temporal que los lazos automáticos
 * (apply-volume-balance, auto-level, apply-drums-vel) respetan vía
 * isChannelVolumeUserHeld() — antes cualquier ajuste manual se revertía al
 * compás siguiente hacia el perfil del género (auditoría 2026-07-08).
 * Retención: window.USER_MIX_HOLD_SECONDS (def 240; 0 = comportamiento antiguo).
 *
 * opts.silencioIntencional: la escritura es un SILENCIO PEDIDO (arco étnico,
 * dinámica de sección flamenco/balkan/arabic, Director Musical en 'descansa',
 * orquestación por sección). Sella el canal para que los lazos que "recuperan"
 * volúmenes (siembra, balance con su suelo 0.02, respiración) NO lo resuciten —
 * el censo de pausas 2026-07-31 encontró que ese parpadeo (silencio pedido por A
 * que B deshace en 1-2 compases) era el solape nº1 de la mezcla. El sello lleva
 * el ORIGEN (string) para diagnóstico. Caduca solo: cualquier escritura SIN el
 * flag que suba el canal por encima de 0.011 lo limpia (el propio gobernador al
 * reactivar la pista, el usuario al mover el fader, el género siguiente).
 * Consulta: isChannelSilencioIntencional(track).
 *
 * opts.nivelDeSeccion: la escritura es EL NIVEL DE ESTA SECCIÓN (texturas de flamenco, árabe y
 * balkan; arco étnico). Sella el canal con género, canción y fase para que el lazo de balance no lo
 * arrastre al perfil del género a mitad de sección (2026-11-10, medido: el bajo de flamenco a 0,84
 * los primeros 23 compases del groove y a 0,59 el resto, según cayera el tic de 16 compases). Caduca
 * solo al cambiar la fase, la canción o el género. Consulta: isChannelNivelDeSeccion(track).
 */
(function() {
  'use strict';

  function setChannelVolume(trackName, value, opts) {
    const track = String(trackName || "").trim();
    if (!track) return;
    let nextVol = clamp(Number(value) || 0, 0, 1);
    const volumenPedido = nextVol;
    const volumenAnterior = state.channels && state.channels[track] ? state.channels[track].volume : undefined;
    // COLCHÓN POR EXCEPCIÓN (2026-09-08, frente 0 del plan del compositor): pad, cuerdas de
    // sección y órgano solo suenan donde el género de referencia los tiene, y con tope. Aquí,
    // en el sumidero único, porque lo escriben CINCO gobernadores (siembra, balance lento,
    // respiración, director, orquestación de banda) y enganchar tres no bastó (rock y funk
    // seguían con el pad a 0,42 por la siembra). El gesto del usuario no pasa por la política.
    if (window.ColchonPorExcepcion && !(opts && opts.userTouched)) {
      try {
        // UN SOLO RELOJ DE FASE (2026-09-17, censo de fallos silenciosos): la orquestación de banda
        // acota con la SECCIÓN ("chorus" → peak, 0,45) y aquí se re-acotaba con la fase MACRO, que
        // al entrar al estribillo aún decía "groove" → 0. La banda escribe una vez por sección, así
        // que las cuerdas perdían el estribillo ENTERO: soul, salsa, latin, bossanova y pop con
        // `strings` escrita y muda los 96 compases. Si hay sección de banda, manda la sección.
        const faseDelColchon = state.autoComposerBandSection || state.autoComposerMacroPhase || 'groove';
        nextVol = clamp(Number(window.ColchonPorExcepcion.acotar(
          String(state.autoComposerGenre || ''), String(faseDelColchon), track, nextVol)) || 0, 0, 1);
      } catch (e) { window.RedDeFallos?.avisar(e, 'ColchonPorExcepcion.acotar (setChannelVolume)'); }
    }
    // EL AIRE DE LA CANCIÓN (2026-09-09, informe "Sala de escucha"): momento desnudo, intro y
    // salida de mezcla. Mismo sitio que el colchón por excepción y por la misma razón: es el
    // único punto por el que pasan los cinco gobernadores. Ver src/autodj/aire-de-la-cancion.js.
    if (window.AireDeLaCancion && !(opts && opts.userTouched)) {
      try {
        nextVol = clamp(Number(window.AireDeLaCancion.acotar(track, nextVol)) || 0, 0, 1);
      } catch (e) { window.RedDeFallos?.avisar(e, 'AireDeLaCancion.acotar'); }
    }
    // EL BAJO DE LA CARA (10-31): aquí y no en el balance, porque la orquestación por sección escribe este fader por encima.
    if (track === 'bass' && !(opts && opts.userTouched)) {
      const bajoDeLaCara = Number(window.getActiveSongRecipe?.()?.bajoDb);
      if (Number.isFinite(bajoDeLaCara)) nextVol = clamp(nextVol * Math.pow(10, clamp(bajoDeLaCara, -9, 3) / 20), 0, 1);
    }
    if (!state.channels) state.channels = {};
    if (!state.channels[track]) state.channels[track] = {};
    // LIMITADOR DE PENDIENTE (2026-08-28, oído: "se suben y bajan los volúmenes a lo
    // loco, bastante desbarajuste" — y medido en el censo: saltos de golpe de 28-33 dB).
    // Varios gobernadores escriben el mismo fader con objetivos distintos; en vez de
    // arbitrar quién gana (proyecto grande), se limita CUÁNTO puede moverse el fader
    // por unidad de tiempo: un cambio aislado (sección nueva tras segundos quietos)
    // pasa casi entero; el tira-y-afloja compás a compás queda suavizado. La bajada
    // corre el doble (callar a tiempo es musical; subir de golpe es susto).
    // Fuera: el usuario (userTouched) y el silencio intencional (debe callar YA).
    // Knobs: window.FADER_SLEW = false lo apaga · FADER_SLEW_PER_SEC (def 0.8).
    // …y la DEVOLUCIÓN de un silencio propio (2026-11-10, `opts.devolucion`: AireDeLaCancion al salir del momento
    // desnudo): no es un gobernador opinando, es deshacer un gesto. Ni se limita ni pone en marcha el reloj del
    // limitador — si lo ponía, el gobernador que escribe la sección nueva justo después (misma pasada, dt ≈ 0) solo
    // podía subir 0,016 y los que escriben UNA vez por sección se quedaban en el nivel de la sección anterior.
    if (window.FADER_SLEW !== false && !(opts && (opts.userTouched || opts.silencioIntencional || opts.devolucion))) {
      // RELOJ MUSICAL EN EL EXPORT (2026-09-24, paridad del render de Node): en el render offline la
      // canción se compone mucho más rápido que el tiempo real, así que medir la pendiente con el reloj de
      // PARED daba un fader que se movía según lo rápido que renderizase la máquina (la app no se repetía
      // a sí misma) y, en Node, con el reloj congelado, un fader que no se movía nunca (bajo 0,80 contra
      // 0,56 de la app: +3 dB). Durante el export el tiempo es el de la canción: paso × duración del paso.
      const pasoDelExport = Number(state.playbackStepCounter);
      const ahoraMs = ((window.__exportOfflineEnCurso === true)
        && Number.isFinite(pasoDelExport) && typeof window.stepDuration === 'function')
        ? pasoDelExport * Number(window.stepDuration()) * 1000
        : Date.now();
      const ultimoMs = Number(state.channels[track].__volWriteMs) || 0;
      const dtSec = Math.max(0.02, Math.min(1.25, (ahoraMs - ultimoMs) / 1000));
      const tasa = Number.isFinite(Number(window.FADER_SLEW_PER_SEC))
        ? Math.max(0.1, Number(window.FADER_SLEW_PER_SEC)) : 0.8;
      const actual = clamp(Number(state.channels[track].volume) || 0, 0, 1);
      const margenSube = tasa * dtSec;
      const margenBaja = tasa * 2 * dtSec;
      nextVol = clamp(nextVol, actual - margenBaja, actual + margenSube);
      state.channels[track].__volWriteMs = ahoraMs;
    }
    state.channels[track].volume = nextVol;
    // MONITOR (2026-10-11): quién movió este fader y cuánto, para la segunda pantalla.
    if (window.Bitacora && window.Bitacora.activa) window.Bitacora.faderEscrito(track, volumenAnterior, nextVol, volumenPedido, opts);
    if (opts && opts.userTouched) {
      state.channels[track].volumeUserTouchedAtMs = Date.now();
    }
    if (opts && opts.nivelDeSeccion) state.channels[track].__nivelDeSeccion = claveDeLaSeccionVigente();
    if (opts && opts.silencioIntencional) {
      state.channels[track].__silencioIntencional =
        opts.silencioIntencional === true ? "gobernador" : String(opts.silencioIntencional);
      // El sello guarda el GÉNERO (mismo patrón probado que __seccionGobiernaVolumen):
      // al cambiar de género deja de coincidir y caduca solo — sin hook de limpieza que
      // se pueda olvidar. Sin esto, un silencio del arco céltico dejaría la flauta
      // atascada a 0 en el género siguiente (el arco no tiene restaurador de salida).
      state.channels[track].__silencioIntencionalGenero = String(state.autoComposerGenre || "");
    } else if (nextVol > 0.011 && state.channels[track].__silencioIntencional) {
      delete state.channels[track].__silencioIntencional;
      delete state.channels[track].__silencioIntencionalGenero;
    }
    const smoothSec = Number(opts && opts.smoothSec) || 0;
    // EN LA REJILLA (2026-11-03, plan de fluidez 1.1): si quien mueve el fader es el compositor, el movimiento
    // es del compás que está componiendo y empieza en su primer tiempo, no «ya» (que es 0,15-0,45 s antes, y
    // segundos con un colchón grande). Si lo mueve el usuario, RejillaDelCompas devuelve currentTime.
    const inicioDelMovimiento = (typeof audioCtx !== "undefined" && audioCtx)
      ? (window.RejillaDelCompas ? window.RejillaDelCompas.instante(audioCtx) : audioCtx.currentTime) : 0;
    if (channels?.[track]?.gain?.gain) {
      if (smoothSec > 0 && typeof audioCtx !== "undefined" && audioCtx) {
        channels[track].gain.gain.setTargetAtTime(nextVol, inicioDelMovimiento, smoothSec);
      } else {
        // FADER SIN CHASQUIDO (2026-09-06): escribir `.value` en seco con la señal a media
        // onda es un salto de amplitud en UNA muestra — exactamente lo que el detector de
        // chasquidos del panel cazó en cada cambio de canción (6, 1 y 11 justo al sembrar
        // la nueva, cuando todos los faders saltan a la vez; 0 el resto del tiempo). 15 ms
        // de rampa es inaudible como movimiento y mata el click. Reversible:
        // FADER_SIN_CLICK (inlineado el 2026-10-16: siempre activo) = false.
        const nodoGanancia = channels[track].gain.gain;
        if ((typeof audioCtx !== 'undefined') && audioCtx && typeof nodoGanancia.linearRampToValueAtTime === 'function') {
          const ahora = inicioDelMovimiento;
          nodoGanancia.cancelScheduledValues(ahora);
          nodoGanancia.setValueAtTime(nodoGanancia.value, ahora);
          nodoGanancia.linearRampToValueAtTime(nextVol, ahora + 0.015);
        } else {
          nodoGanancia.value = nextVol;
        }
      }
    }
    // THEREMIN Y SAWBLADE: OSCILADORES CONTINUOS, FUERA DEL MIXER (2026-07-31).
    //
    // Medido en la sesión del usuario, en techno: `theremin` con 0 NOTAS y el fader a 0,0001
    // sonando a −33,1 dB, o sea 17 dB por encima del suelo de ruido. Ni notas, ni volumen, y aun
    // así mete señal — en cualquier género, porque el apagado por volumen minúsculo es el
    // mecanismo estándar del proyecto.
    //
    // La razón es que estos dos no son voces por nota: son osciladores que arrancan una vez y
    // suenan de continuo con su PROPIA ganancia (thereminState.gainNode, sawBladeState.outputGain),
    // ajena a channels[x]. El intento anterior de cablearlos lo puse en el sync de clips y no
    // llega; este setter sí, porque es el dueño único del volumen de canal y por él pasan todos
    // los escritores: el usuario, la siembra, el gobernador y el force-off del runtime estable.
    if (track === "theremin" || track === "sawblade") {
      const ctxAux = (typeof audioCtx !== "undefined" && audioCtx) ? audioCtx : window.audioCtx;
      const ahora = ctxAux ? ctxAux.currentTime : 0;
      const aux = (track === "theremin") ? window.thereminState : window.sawBladeState;
      const nodo = aux && (aux.gainNode || aux.outputGain);
      if (nodo && nodo.gain && ctxAux) {
        // Su propio volumen sigue mandando sobre el timbre; el del canal lo ESCALA. Con 0 (o el
        // 0,0001 del force-off) se va a silencio de verdad, y al subir el fader vuelve.
        const propio = Number(aux.volume);
        const base = Number.isFinite(propio) && propio > 0 ? propio : 1;
        try { nodo.gain.setTargetAtTime(base * nextVol, ahora, 0.05); } catch (e) { window.RedDeFallos?.anotar(e, 'set-channel-volume.js · setChannelVolume'); /* tolerar */ }
      }
    }

    // Sistema unificado de audio (reemplaza MixerSubsystem)
    if (typeof applyTrackAudioVolume === "function") {
      applyTrackAudioVolume(track, nextVol);
    }
    // Y el fader de las voces melódicas, en su nodo (src/instruments/fader-melodico.js, 10-06).
    if (window.FaderMelodico) window.FaderMelodico.aplicar(track, nextVol);
    // MixerSubsystem removido - funcionalidad unificada en app.js
    if (typeof syncTrackMixUi === "function") syncTrackMixUi(track, { volume: nextVol });
  }

  // ¿El usuario ha tocado este fader hace poco? Los lazos de auto-mezcla lo
  // consultan y se saltan el canal mientras dure la retención. El género/canción
  // siguientes no lo limpian a propósito: el TTL es el único árbitro (simple y
  // predecible); con USER_MIX_HOLD_SECONDS=0 se desactiva y vuelve el pisado.
  function isChannelVolumeUserHeld(trackName) {
    const track = String(trackName || "").trim();
    const touchedAtMs = Number(state?.channels?.[track]?.volumeUserTouchedAtMs);
    if (!Number.isFinite(touchedAtMs)) return false;
    const holdSeconds = Number.isFinite(Number(window.USER_MIX_HOLD_SECONDS))
      ? Number(window.USER_MIX_HOLD_SECONDS) : 240;
    if (holdSeconds <= 0) return false;
    return (Date.now() - touchedAtMs) < holdSeconds * 1000;
  }

  // ¿Este canal está callado A PROPÓSITO por un gobernador? Devuelve el origen
  // (string) o false. Los lazos que reponen volúmenes lo consultan y se saltan
  // el canal — un silencio pedido no se resucita ni se sube al suelo del clamp.
  function isChannelSilencioIntencional(trackName) {
    const canal = state?.channels?.[String(trackName || "").trim()];
    const sello = canal?.__silencioIntencional;
    if (!sello) return false;
    // Sello de otro género = caducado (el silencio era de aquella canción, no de esta).
    if (String(canal.__silencioIntencionalGenero || "") !== String(state?.autoComposerGenre || "")) return false;
    return String(sello);
  }

  // Género, canción y fase que suenan: lo que un nivel de sección sella y con lo que caduca.
  // La fase es la del compás que SUENA, no la publicada: el arco étnico escribe antes de que se publique la nueva
  // (medido en celta: el nivel del pico se escribía con la fase aún en «groove» y el sello nacía caducado).
  function claveDeLaSeccionVigente() {
    let fase = String(state?.autoComposerMacroPhase || '').toLowerCase();
    if (typeof window.getAutoComposerPhaseAtBar === 'function') {
      try {
        const faseDelCompas = window.getAutoComposerPhaseAtBar(Math.floor((Number(state?.playbackStepCounter) || 0) / (Number(window.STEPS) || 16)));
        if (faseDelCompas && faseDelCompas.key) fase = String(faseDelCompas.key).toLowerCase();
      } catch (e) { window.RedDeFallos?.avisar(e, 'setChannelVolume: fase del compás que suena'); }
    }
    return [String(state?.autoComposerGenre || ''), Number(state?.autoComposerSongCounter) || 0, fase].join('|');
  }

  // ¿El nivel de este canal lo puso la textura de la sección que está sonando? El lazo de balance lo
  // consulta y se salta el canal: en su sección manda la textura; el balance corrige lo que nadie dirige.
  function isChannelNivelDeSeccion(trackName) {
    const canal = state?.channels?.[String(trackName || "").trim()];
    return Boolean(canal && canal.__nivelDeSeccion) && canal.__nivelDeSeccion === claveDeLaSeccionVigente();
  }

  window.setChannelVolume = setChannelVolume;
  window.isChannelNivelDeSeccion = isChannelNivelDeSeccion;
  window.isChannelVolumeUserHeld = isChannelVolumeUserHeld;
  window.isChannelSilencioIntencional = isChannelSilencioIntencional;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] setChannelVolume cargado');
})();
