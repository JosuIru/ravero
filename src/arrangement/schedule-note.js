/**
 * AUTO-MIGRATED: scheduleNote (Fase 3)
 */
(function() {
  'use strict';

  // NIVEL DE UNA PISTA EN SU SECCIÓN — decisión ÚNICA, para que el motor y las sondas usen
  // exactamente el mismo código (si la sonda replica la fórmula, mide su copia, no el motor).
  //
  // El suelo existe por una razón buena: antes era 0,7 plano para todos y el contraste
  // verso↔estribillo de la batería quedaba en 2-3 dB ("todo igual de intenso, sin forma");
  // bajarlo a 0,5 hizo del verso/intro/break un valle real, con el kick más alto para que no
  // desaparezca el pulso. Eso se conserva.
  //
  // LO QUE NO PUEDE HACER EL SUELO ES RESUCITAR UN SILENCIO (2026-08-22). Los planes de
  // sección declaran ceros a propósito —techno abre con `snare: 0, clap: 0`, o sea que la
  // caja y el clap NO EXISTEN en la intro y entran después: ese es el gesto de club— y
  // `Math.max(0,5, 0)` los devolvía a media ganancia. Medido sobre las tablas: de 1540
  // entradas de ganancia, 13 son cero y 400 caen bajo el suelo → el 27 % no se aplicaba como
  // está escrito, y por eso la percusión salía PLANA en las cinco electrónicas medidas con
  // eval:arco (techno 3,25-3,96 capas de intro a peak: nunca entra ni sale nada).
  // Un 0 explícito es intención declarada, no un accidente que haya que proteger: se respeta.
  // Los valores intermedios siguen con su suelo, que para eso está.
  // Knob: window.SECTION_GAIN_FLOOR (suelo). (SECTION_GAIN_RESPETA_CERO: knob retirado el 2026-10-13.)
  // SUELO POR PISTA, no en bloque (2026-08-22). Respetar los 13 ceros arregló las intros,
  // pero quedaban 400 valles declarados por debajo del suelo, y al mirar CUÁLES son la
  // respuesta salió sola: 196 de clap y 103 de snare — el 75 % — contra 34 de kick, 45 de
  // hihat y 35 de bass. O sea que el suelo estaba aplastando casi solo a los elementos de
  // COLOR, que son justo los que marcan las secciones entrando y saliendo, y casi nunca al
  // esqueleto rítmico. Un clap al 12 % en un verso no descuadra ninguna mezcla: abre hueco.
  // Un kick al 18 %, sí — por eso el pulso conserva su suelo alto.
  // (clap mediana declarada 0,39 y percentil 10 en 0,12; kick mediana 0,84 y p10 0,45.)
  const SUELO_POR_PISTA = { kick: 0.66, bass: 0.5, hihat: 0.5, snare: 0.12, clap: 0.12 };

  // EL BREAK ES LA EXCEPCIÓN DEL KICK (2026-08-22). El suelo alto del kick tiene sentido en
  // el 95 % de la canción: es el pulso y no puede evaporarse. Pero en un BREAKDOWN el pulso
  // se va A PROPÓSITO — ese es el gesto entero, quitar el suelo bajo los pies para que el
  // drop vuelva a ponerlo. Y ahí el suelo lo estaba impidiendo: de 27 secciones de tipo
  // break/breakdown en las tablas, 25 declaran el kick por debajo de 0,66 y las 25 sonaban
  // exactamente a 0,66. El breakdown de trance pide 0,25 y sonaba a 0,66; psytrance y
  // minimal, 0,25; dubstep, 0,28; EDM, 0,30. Por eso eval:arco medía que el break no rompe
  // (house: nivelPerc 3,09 en break contra 3,15 en peak, con la energía a la mitad).
  // En esas secciones el kick baja a un suelo de 0,2, que deja pasar los 25 valores tal como
  // están escritos sin llegar nunca a enmudecerlo del todo.
  const SUELO_KICK_EN_BREAK = 0.2;
  const ES_SECCION_DE_BREAK = /break|down/i;

  function nivelDeSeccionParaPista(track, nivelDeclarado, nombreDeSeccion) {
    const nivel = Number(nivelDeclarado);
    if (!Number.isFinite(nivel)) return 1;
    // LA BATERÍA QUE SOLEA SUENA ENTERA (2026-11-18, dirigir-la-banda.js): el oyente le ha dado la palabra, y con la caja y
    // la palmada en el cero de la intro de techno su solo era bombo y charles. Mientras dura, sus piezas van a su nivel.
    // …Y la caja que toca el ritmo del oyente (la-banda-contesta.js): en techno la sección la tiene a cero y no sonaba.
    if (nivel < 0.85 && (window.DirigirLaBanda?.soloDeBateria?.() || (track === 'snare' && window.DirigirLaBanda?.contesta?.tocaTuRitmo?.() === true))) return 0.85;
    if (nivel === 0) return 0;
    // SECTION_GAIN_FLOOR sigue mandando cuando se fija a mano (A/B en vivo): pisa la tabla
    // entera menos el kick, que conserva su suelo alto fuera de los breaks.
    const sueloAMano = Number(window.SECTION_GAIN_FLOOR);
    const sueloBase = Number.isFinite(sueloAMano)
      ? sueloAMano
      : (SUELO_POR_PISTA[track] !== undefined ? SUELO_POR_PISTA[track] : 0.5);
    let sueloDeLaPista = sueloBase;
    if (track === "kick") {
      const enBreak = ES_SECCION_DE_BREAK.test(String(nombreDeSeccion || ""));
      sueloDeLaPista = enBreak ? Math.max(SUELO_KICK_EN_BREAK, sueloBase > 0.66 ? sueloBase : 0)
        : Math.max(0.66, sueloBase);
    }
    // EL CLUB ARRANCA CON EL PULSO (2026-10-20, el usuario: «el inicio vacío pasa en muchos géneros… componen como
    // bandas, no como música club»). Medido en house (espía de faders, compases 0-7): kick 0,94 pero charles 0,60
    // × perfil de intro y bajo 0,56 — en el espectrograma, 18 s sin nada por encima de 1 kHz. Las referencias de
    // club tienen bombo, charles y bajo a nivel pleno desde el segundo 0: la intro de club no es «menos», es la
    // misma base sin las capas de arriba. Aquí el esqueleto (bombo, charles, bajo) entra pleno en la intro de los
    // géneros de club; las melódicas siguen con su plan. Knob: window.CLUB_ARRANCA_CON_EL_PULSO = false.
    // (window.* y typeof: el validador check:secciones evalúa esta función AISLADA, sin el resto del IIFE.)
    if (typeof window !== "undefined" && typeof window.clubArrancaConElPulso === "function"
        && window.clubArrancaConElPulso(track, nombreDeSeccion)) return Math.max(0.9, nivel);
    return Math.max(sueloDeLaPista, nivel);
  }
  window.nivelDeSeccionParaPista = nivelDeSeccionParaPista;
  const GENEROS_QUE_ARRANCAN_CON_EL_PULSO = /^(house|deephouse|techhouse|trance|acid|psytrance|goa)$/;
  const PISTAS_DEL_PULSO = /^(kick|hihat|bass)$/;
  function clubArrancaConElPulso(track, nombreDeSeccion) {
    if (window.CLUB_ARRANCA_CON_EL_PULSO === false || !PISTAS_DEL_PULSO.test(String(track || ""))) return false;
    if (!/intro/i.test(String(nombreDeSeccion || ""))) return false;
    return GENEROS_QUE_ARRANCAN_CON_EL_PULSO.test(String(state.autoComposerGenre || "").toLowerCase());
  }
  window.clubArrancaConElPulso = clubArrancaConElPulso;

  // EL BOMBEO NO LLEGABA (2026-10-13, usuario en house y deephouse: «todo se oye a la vez… rústico»). Los dos
  // bloques de bombeo melódico de scheduleNote buscaban pad, chords, stab, keys… en `channels`, que solo tiene
  // bombo, caja, charles, bajo y palmada (TRACKS en app-constants): esas pistas viven en canalesMelodicosActivos
  // (trigger-one-shot), así que ningún colchón bombeó NUNCA, ni en el club ni en la fusión. Mismo hallazgo que
  // maquina-del-alma.js. Probado primero en house y deep (oído ✓ 10-13), ahora en todos.
  // Knobs: window.PUMP_MELODICO_REAL = false (como antes: no bombea nada) · PUMP_MELODICO_REAL_GENEROS (RegExp:
  // restringe a esos géneros).
  function bombeoMelodicoRealActivo(genero) {
    if (window.PUMP_MELODICO_REAL === false || typeof window.canalesMelodicosActivos !== "function") return false;
    return !(window.PUMP_MELODICO_REAL_GENEROS instanceof RegExp) || window.PUMP_MELODICO_REAL_GENEROS.test(genero);
  }
  // Los géneros en los que el bajo compuesto cede al bombo (ver el bloque del bajo en scheduleNote).
  const GENEROS_CUYO_BAJO_BOMBEA = /^(house|deephouse|techhouse|techno|hardtechno|trance|acid|psytrance|goa|edm|minimal|electro|dark)$/;   // +dark (12-12): techno oscuro de nave, el bombo manda
  function bombearPistasMelodicas(pistas, time, cantidad, ventana) {
    const genero = String(state.autoComposerGenre || "").toLowerCase();
    const canalesMelodicos = bombeoMelodicoRealActivo(genero) ? window.canalesMelodicosActivos({ todos: true }) : [];
    for (let i = 0; i < pistas.length; i += 1) {
      const idPista = pistas[i];
      if (state.channels?.[idPista]?.muted) continue;
      // Una pista puede tener un canal por ruta de salida: bombean todos, o la ruta que se salte se oiría plana.
      const canalesDeLaPista = channels[idPista] ? [channels[idPista]]
        : canalesMelodicos.filter((canalMelodico) => canalMelodico.__pista === idPista);
      for (let j = 0; j < canalesDeLaPista.length; j += 1) {
        if (canalesDeLaPista[j] && canalesDeLaPista[j].sidechainGain) {
          pumpSidechain(canalesDeLaPista[j].sidechainGain, time, cantidad, ventana);
        }
      }
    }
  }

  // AIRE ENTRE CANCIONES (2026-08-26): tras el cierre de una canción de género de forma,
  // medio compás de silencio compuesto — no se dispara NADA y la cola del acorde final
  // respira. Lo siembra run-bar en la frontera de canción; aquí está su único lector.
  // La meta es un paso absoluto, y ese contador vuelve atrás con Stop y Play, un seek o la vuelta
  // de la ventana: faltando más que el aire entero, la meta es de otro reloj y se descarta en vez de
  // callar la canción durante minutos hasta alcanzarla.
  function callaElAireEntreCanciones(absoluteStep) {
    if (!Number.isFinite(state.__aireEntreCancionesHastaStep)) return false;
    // Plantado un compás antes (run-bar, «EL AIRE VA AL FINAL»): hasta su primer paso, a esperar.
    const desdeElPaso = Number(state.__aireEntreCancionesDesdeStep);
    if (Number.isFinite(desdeElPaso) && absoluteStep < desdeElPaso && desdeElPaso - absoluteStep <= 16) return false;
    const pasosQueFaltanDeAire = state.__aireEntreCancionesHastaStep - absoluteStep;
    if (pasosQueFaltanDeAire > 0 && pasosQueFaltanDeAire <= state.__aireEntreCancionesPasos) return true;
    state.__aireEntreCancionesHastaStep = null;
    return false;
  }

  function scheduleNote(step, time) {
    // Verificar que el sistema de audio está inicializado
    // Se baja antes de cualquier salida: vale un paso, y la leen las capas que corren después sin pasar por aquí.
    state.__pasoEnSilencioCompuesto = false;
    if (!audioCtx || !channels || !channels.kick) return;
  
    const stepDur = stepDuration();
    applyAutomationStep(step, time, stepDur);
    const arrangement = getArrangementForStep(state.playbackStepCounter);
    const arrangementGain = arrangement.gain;
    const sectionFeel = getAutoComposerSectionFeel(arrangement?.name || "");
    if (state.autoComposerEnabled && state.playing && step % 4 === 0) {
      applyAutoComposerSectionAutomix(arrangement?.name || "loop", { smooth: true });
    }
    if (arrangement.name !== state.arrangementSectionName) {
      // EL REGALO EN LA REPETICIÓN (2026-08-26, plan "temazos" pieza 2). La 2ª/3ª vez
      // que suena la MISMA sección dentro de una canción trae UNA cosa nueva — el oído
      // premia la sorpresa dentro de lo conocido; hoy la repetición era idéntica. Aquí
      // (frontera de sección, reloj de reproducción) se cuenta la ocurrencia por canción
      // y se sortea DETERMINISTA el regalo; su lector vive en track-step-trigger (una
      // octava arriba del arp, o del lead si es synth — el trigger degrada solo).
      if (state.autoComposerEnabled) {
        const cancionRegalo = Number(state.autoComposerSongCounter) || 0;
        if (!state.__regaloVeces || state.__regaloVeces.cancion !== cancionRegalo) {
          state.__regaloVeces = { cancion: cancionRegalo, veces: {} };
        }
        const nombreSeccion = String(arrangement.name || 'loop');
        const vez = (state.__regaloVeces.veces[nombreSeccion] || 0) + 1;
        state.__regaloVeces.veces[nombreSeccion] = vez;
        if (vez >= 2) {
          // Sorteo estable por (canción, sección, ocurrencia): la misma repetición
          // siempre trae el mismo regalo — identidad, no lotería por compás.
          let hashRegalo = 0;
          const claveRegalo = cancionRegalo + '|' + nombreSeccion + '|' + vez;
          for (let i = 0; i < claveRegalo.length; i += 1) hashRegalo = (hashRegalo * 31 + claveRegalo.charCodeAt(i)) % 997;
          state.__regaloActivo = { tipo: (hashRegalo % 2 === 0) ? 'arp-octava' : 'lead-octava', seccion: nombreSeccion };
        } else {
          state.__regaloActivo = null;
        }
      } else {
        state.__regaloActivo = null;
      }
      updateArrangementLabel(arrangement.name);
    }
    let sidechainTriggered = false;
    // Usar Set para búsqueda O(1) en lugar de array.includes() O(n)
    const sidechainSourcesSet = getSidechainSourceTracksSet(state.sidechainSource);
  
    // Calcular step absoluto para el arrangement
    const absoluteStep = state.playbackStepCounter || 0;
    const currentBar = Math.floor(absoluteStep / STEPS);
  
    // Optimización: solo sincronizar patrones al inicio del compás (step 0)
    // para evitar overhead en cada step que causa minicortes de audio
    if (step === 0) {
      syncMixerPatternsFromArrangement(absoluteStep);
  
      // FIX 3: Crear snapshot de patrones al inicio de cada barra
      // Esto evita que modificaciones del AutoComposer afecten la barra actual
      state.patternsSnapshot = createPatternsSnapshot(state.patterns);
      state.patternsSnapshotBar = currentBar;
    }
  
    // Usar el snapshot si existe y corresponde a la barra actual, sino usar patterns actual
    const playbackPatterns = (state.patternsSnapshot && state.patternsSnapshotBar === currentBar)
      ? state.patternsSnapshot
      : state.patterns;
  
    // Optimización: cachear playbackTracks para evitar .map() en cada step
    const playbackTracks = getPlaybackTracksCache();
  
    // Protección simple de low-end: si hay varias pistas tipo bass activas,
    // atenuar su energía para evitar acumulación y "bola" en graves.
    // Usar for loop en lugar de reduce para evitar crear closures (reduce GC)
    // CACHÉ POR COMPÁS (07-29, oído: "al rato microparones y congelamiento total"). Este
    // bucle corre en CADA PASO —16 veces por compás— y en r347 le metí una llamada a
    // getActiveArrangementClipForTrack, que rebusca entre todos los clips del arreglo. Era
    // trabajo nuevo en el bucle más caliente del motor, y de los que no se nota al principio
    // y ahoga el hilo de audio al rato. El conteo de pistas de bajo NO cambia dentro de un
    // compás: basta calcularlo una vez y reutilizarlo los 15 pasos restantes.
    const cacheBass = scheduleNote._cacheBassLike || (scheduleNote._cacheBassLike = { bar: -1, n: 1 });
    let bassLikeTrackCount = 0;
    if (cacheBass.bar === currentBar) { bassLikeTrackCount = cacheBass.n; }
    else for (let bti = 0; bti < playbackTracks.length; bti++) {
      const bassTrack = playbackTracks[bti];
      const ch = state.channels?.[bassTrack];
      if (mutedHas(bassTrack, state.muted, ch)) continue;
      if (soloBlocks(bassTrack, state.soloed, ch, state.channels)) continue;
      if (!isBassLikeTrack(bassTrack, ch?.instrument)) continue;
      // SOLO LOS QUE TIENEN ALGO QUE TOCAR (07-29, oído: "el bajo se oye pero un poco
      // bajo", justo después de destapar el bajo mudo de los electrónicos en r346).
      // Este guard contaba tracks PRESENTES, no tracks que SUENAN. En trance conviven
      // `bass` y `bass_synth` y ambos casan con isBassLikeTrack, así que el conteo daba 2
      // y el bajo real perdía 1/√2 ≈ −3 dB para dejar sitio a un segundo grave que no
      // existe (medido con quienSono: solo dispara `bass`, ni una voz de `bass_synth`).
      // El guard tiene sentido —dos graves a la vez embarran— pero solo si los dos suenan.
      const patronConPasos = Array.isArray(playbackPatterns?.[bassTrack])
        && playbackPatterns[bassTrack].some(Boolean);
      let clipConNotas = false;
      if (!patronConPasos && arrangementState?.enabled
          && typeof getActiveArrangementClipForTrack === "function") {
        // Solo para los bass-like sin patrón (uno o dos por sesión): coste despreciable.
        const clipBass = getActiveArrangementClipForTrack(bassTrack, absoluteStep);
        clipConNotas = !!(clipBass && !clipBass.muted
          && ((clipBass.midi?.notes?.length || clipBass.notes?.length || 0) > 0));
      }
      if (!patronConPasos && !clipConNotas) continue;
      bassLikeTrackCount++;
    }
    if (cacheBass.bar !== currentBar) { cacheBass.bar = currentBar; cacheBass.n = bassLikeTrackCount; }
    const lowEndGuardMul = bassLikeTrackCount > 1
      ? clamp(1 / Math.sqrt(bassLikeTrackCount), 0.58, 1)
      : 1;
  
    // DELAY THROW — el eco como gesto (2026-08-26, lección del dub techno berlinés y del dub del radar
    // de referencias): en dub el DELAY compone — una frase lanzada al eco en el momento
    // justo responde en el hueco siguiente. El delay del motor es un send de MÁSTER
    // (mezcla → delay → wet), que es exactamente la mesa dub: aquí se EMPUJA el wet un
    // instante en el último pulso de la frase de 4 compases y se suelta — la cola de la
    // frase se va al eco y el eco contesta. Probabilístico (~55%: gesto, no tic) y solo
    // en los géneros donde el eco es idioma.
    if (state.autoComposerEnabled && step === STEPS - 4) {
      const barAbsThrow = Math.floor(absoluteStep / STEPS);
      const generoThrow = String(state.autoComposerGenre || '').toLowerCase();
      const caraThrow = String(state.autoComposerSongRecipe?.subgenre || '').toLowerCase();
      const esDubThrow = /^(reggae|asiandub|raggamuffin|dub|dubstep|minimal|techno|jungle|trip)/.test(generoThrow)
        || (generoThrow === 'fusion' && /^(trip|dublento)$/.test(caraThrow));
      // CARTA ECO (baraja del club): en el compás previo a cada llegada fuerte el último pulso se va al
      // delay SIEMPRE, en cualquier género de club — el eco ocupa el sitio del hueco (que esa carta quita).
      const faseDelEco = String(state.autoComposerMacroPhase || '').toLowerCase();
      const faseSiguienteDelEco = String(state.autoComposerNextMacroPhase || '').toLowerCase();
      const ecoDeLaCarta = window.BarajaDeSorpresas?.cartaDeClub?.()?.nombre === 'eco'
        && faseSiguienteDelEco !== faseDelEco && /^(peak|drop)$/.test(faseSiguienteDelEco);
      if (ecoDeLaCarta || (esDubThrow && (barAbsThrow % 4) === 3 && Math.random() < 0.55)) {
        const wetThrow = (typeof delayWet !== 'undefined' && delayWet) || window.delayWet;
        if (wetThrow && wetThrow.gain && audioCtx) {
          const baseThrow = Number(wetThrow.gain.value) || 0.15;
          // Empuje ×2.5 con techo 0.5: audible como respuesta, nunca como inundación.
          const picoThrow = Math.min(0.5, Math.max(baseThrow * 2.5, baseThrow + 0.15));
          try {
            wetThrow.gain.setValueAtTime(baseThrow, time);
            wetThrow.gain.linearRampToValueAtTime(picoThrow, time + 0.06);
            // Vuelta suave a la base SIN cancelar programaciones ajenas (setTarget).
            wetThrow.gain.setTargetAtTime(baseThrow, time + stepDur * 3, 0.22);
            const t = window.__delayThrowStats || (window.__delayThrowStats = { throws: 0 });
            t.throws += 1;
          } catch (e) { window.RedDeFallos?.avisar(e, "el gesto nunca rompe el paso"); }
        }
      }
    }

    // EL EVENTO ÚNICO (plan 08-26 punto 6): lo que pasa UNA sola vez es lo que separa
    // el temazo de la textura. Por canción, sorteo determinista (songCounter): ~55% de
    // canciones llevan UN gesto irrepetible en un compás del cuerpo (40-70% de la
    // canción, frontera de frase de 4): CORTE A TIJERA (medio compás de silencio total,
    // como si el técnico cortara la cinta) o STOP-TIME (un compás donde solo queda el
    // kick — el break de la banda). Fuera atmosféricos y clásica (su dramaturgia no
    // conoce la tijera). Knob: window.EVENTO_UNICO = false.
    // Las banderas valen un paso y se bajan fuera de la guarda: si el evento cae y la canción pasa a un género
    // excluido, nadie llegaba a bajarlas y la pista se quedaba solo con el bombo.
    state.__stopTimeEnEsteCompas = false;
    let quienAguantaElStopTime = null;
    state.__killswitchEnEsteCompas = false;
    if (window.EVENTO_UNICO !== false && state.autoComposerEnabled) {
      const generoEvento = String(state.autoComposerGenre || '').toLowerCase();
      if (!/^(ambient|newage|chillout|lofi|ingravidez|sueno|classical|orchestral|cinematic|medieval|mixed)$/.test(generoEvento)) {
        const nCancionEvento = Math.abs(Math.round(Number(state.autoComposerSongCounter) || 0));
        const compasesCancion = Math.round(Number(state.autoComposerSongBars) || 0);
        if (!state.__eventoUnico || state.__eventoUnico.cancion !== nCancionEvento) {
          const semillaEv = (nCancionEvento * 2654435761) >>> 0;
          // Con la baraja del club, el gesto de mitad de canción solo cae cuando sale su carta (familia
          // `cuerpo`) y es la de la carta: el 55 % a ciegas coincidía con el evento de la llegada.
          const cartaDeCuerpo = window.BarajaDeSorpresas?.cartaDeClub?.();
          const llevaEvento = (cartaDeCuerpo ? cartaDeCuerpo.familia === 'cuerpo' : (semillaEv % 100) < 55)
            && compasesCancion >= 24;
          // Compás elegido: entre el 40% y el 70% de la canción, en frontera de frase de 4.
          const compasElegido = llevaEvento
            ? Math.round((0.4 + ((semillaEv >>> 8) % 31) / 100) * compasesCancion / 4) * 4
            : -1;
          // KILLSWITCH (2026-08-28, el interruptor de «interruptor»): si el guitarrista de la
          // canción lo trae, el evento único ES el killswitch — un compás donde la
          // guitarra parpadea en semicorcheas (gate on/off) mientras la banda sigue.
          const guitarristaEv = window.GuitarristaDeLaCancion ? window.GuitarristaDeLaCancion.modelo() : null;
          const tipoEvento = (guitarristaEv && guitarristaEv.killswitch)
            ? 'killswitch'
            : (cartaDeCuerpo ? cartaDeCuerpo.nombre : (((semillaEv >> 16) & 1) ? 'tijera' : 'stoptime'));
          state.__eventoUnico = { cancion: nCancionEvento, bar: compasElegido, tipo: tipoEvento };
        }
        const ev = state.__eventoUnico;
        if (ev.bar >= 8 && Math.round(Number(state.autoComposerBarEnCancion) || -1) === ev.bar) {
          if (ev.tipo === 'tijera') {
            // Medio compás de NADA (steps 8-15): el silencio como golpe de efecto.
            if (step >= STEPS / 2) {
              const st = window.__eventoUnicoStats || (window.__eventoUnicoStats = { tijeras: 0, stops: 0 });
              if (step === STEPS / 2) st.tijeras += 1;
              state.__pasoEnSilencioCompuesto = true;
              return;
            }
          } else if (ev.tipo === 'killswitch') {
            // KILLSWITCH: la guitarra parpadea en 16avos (el bucle de pistas lo aplica).
            state.__killswitchEnEsteCompas = true;
            const st = window.__eventoUnicoStats || (window.__eventoUnicoStats = { tijeras: 0, stops: 0, killswitch: 0 });
            if (step === 0) st.killswitch = (st.killswitch || 0) + 1;
          } else {
            // STOP-TIME: la señal se publica aquí y el bucle de pistas (que sí conoce
            // cada trackId) calla todo salvo el kick.
            // SOLO EL BOMBO… Y SIN BOMBO (2026-12-28, crossover y big beat de fusión): en el mismo compás caía el gesto que
            // quita el bombo al entrar en el pico (plan-de-cancion, `bombo`) y quedaban casi dos segundos a cero, que se oyen
            // como un fallo. Con el bombo callado o roto aguanta la batería entera: la banda para y el ritmo sigue. Se pregunta
            // por lo que va a sonar (el clip del arreglo), no por el patrón vivo, que en el crossover escribía otros golpes.
            const primerPaso = absoluteStep - step;
            const bomboFuera = Boolean(state.__gestoHipnotico && state.__gestoHipnotico.tipo === 'bombo') || window.__falsoDropEnEsteCompas === true;
            const vaANegras = !bomboFuera && [0, 1, 2, 3].every((pulso) => shouldTrackPlayWithArrangement('kick', pulso * STEPS / 4,
              primerPaso + pulso * STEPS / 4, playbackPatterns, state.muted, state.soloed));
            quienAguantaElStopTime = vaANegras ? /^kick/ : /^(kick|snare|clap|hihat|hat|openhat|ride|crash|tom|perc|conga|bongo)/;
            state.__stopTimeEnEsteCompas = vaANegras;   // la lee la percusión electrónica: con la batería entera, ella también sigue
            const st = window.__eventoUnicoStats || (window.__eventoUnicoStats = { tijeras: 0, stops: 0 });
            if (step === 0) st.stops += 1;
          }
        }
      }
    }

    // EL HUECO ANTES DEL DROP — the gap (2026-08-26, plan "temazos" pieza 1). El truco
    // de llegada más potente del club: el último PULSO antes del drop calla TODO (solo
    // el riser sigue subiendo — va por su propia ruta de FX y no pasa por aquí) y el
    // drop cae sobre el vacío. Usa el lookahead de fase de apply-macro-structure (la
    // fase del compás siguiente, mismo reloj de composición): en el último compás de un
    // build/break cuyo siguiente compás es el clímax, los últimos DROP_GAP_STEPS pasos
    // (def 4 = una negra) no disparan nada. Solo familias electronic/urban: en banda el
    // stop-time ya existe como gesto propio (__songDrumTacet).
    // Knobs: window.DROP_GAP = false · window.DROP_GAP_STEPS (1-8, def 4).
    // Con la baraja del club, el hueco solo cae si la carta de la canción lo pide (baraja-de-sorpresas.js).
    if (state.autoComposerEnabled
        && window.BarajaDeSorpresas?.huecoEnCadaDrop?.() !== false) {
      const faseGap = String(state.autoComposerMacroPhase || '').toLowerCase();
      const faseSiguienteGap = String(state.autoComposerNextMacroPhase || '').toLowerCase();
      if ((faseGap === 'build' || faseGap === 'break')
          && faseSiguienteGap !== faseGap
          && /^(peak|drop|chorus|groove)$/.test(faseSiguienteGap)) {
        // TODAS LAS FAMILIAS ROMPEN, NO SOLO LA ELECTRÓNICA (2026-08-31, oído: "en general
        // les falta romper como a la del coche fantástico"). El hueco antes del golpe es EL
        // gesto que hace que una canción tenga un antes y un después, y estaba limitado a
        // electronic/urban. De las cuatro familias del catálogo, `world` —classical,
        // orchestral, cinematic, árabe, celta, medieval…— no tenía NINGÚN gesto de rotura, y
        // el silencio antes del tutti es de lo más idiomático que existe en una orquesta.
        //   `band` entra también, pero con la MITAD de hueco: en una banda un silencio de
        // negra entera es un frenazo, y además ya tiene su propio stop-time por canción
        // (__songDrumTacet, un compás sorpresa) — son gestos distintos y no conviene que
        // sumen. Dos pasos bastan para que se note el vacío y entre el golpe.
        const familiaGap = (typeof window.getGenreFamily === 'function')
          ? window.getGenreFamily(String(state.autoComposerGenre || '').toLowerCase()) : null;
        if (familiaGap === 'electronic' || familiaGap === 'urban'
            || familiaGap === 'world' || familiaGap === 'band') {
          const gapBase = Math.max(1, Math.min(8, Number(window.DROP_GAP_STEPS) || 4));
          const pasosDeGap = (familiaGap === 'band') ? Math.max(1, Math.round(gapBase / 2)) : gapBase;
          if (step >= STEPS - pasosDeGap) {
            const g = window.__dropGapStats || (window.__dropGapStats = { pasosCallados: 0, huecos: 0 });
            g.pasosCallados += 1;
            if (step === STEPS - pasosDeGap) g.huecos += 1;
            state.__pasoEnSilencioCompuesto = true;
            return;
          }
        }
      }
    }

    if (callaElAireEntreCanciones(absoluteStep)) {
      state.__pasoEnSilencioCompuesto = true;
      return;
    }

    // Usar for loop en lugar de forEach para evitar crear closures (reduce GC durante reproducción)
    for (let trackIdx = 0; trackIdx < playbackTracks.length; trackIdx++) {
      const track = playbackTracks[trackIdx];
      // STOP-TIME del evento único: un compás donde solo queda el kick (o la batería, si el bombo va suelto).
      if (quienAguantaElStopTime && !quienAguantaElStopTime.test(String(track || '').toLowerCase())) continue;
      // FALSO DROP (baraja del club, lo arma run-bar): el primer compás de la llegada sin suelo.
      if (window.__falsoDropEnEsteCompas === true && /^(kick|bass|sub|reese|808)/.test(String(track || '').toLowerCase())) continue;
      // Killswitch: solo las pistas de guitarra (y el lead, que en estos géneros ES la
      // guitarra) parpadean en semicorcheas alternas; el resto de la banda sigue.
      if (state.__killswitchEnEsteCompas && step % 2 === 1
          && /^(guitar|lead$)/.test(String(track || '').toLowerCase())) continue;
  
      // DEBUG: Ver por qué guitar_lead no pasa shouldTrackPlayWithArrangement (solo en modo debug)
      if (DEBUG_PERF_LOGGING && track === "guitar_lead" && step === 0) {
        const shouldPlay = shouldTrackPlayWithArrangement(track, step, absoluteStep, playbackPatterns, state.muted, state.soloed);
        const clip = getActiveArrangementClipForTrack(track, absoluteStep);
        const midiClip = clip?.midiClipId ? getMidiClip(clip.midiClipId) : null;
        const midiNotes = midiClip?.notes?.length || 0;
        const clipNoteCount = state.clipNotes?.filter(n => n?.midi).length || 0;
        const firstPitches = midiClip?.notes?.slice(0, 4).map(n => n.pitch).join(",") || "none";
        perfLog("guitar_lead", `shouldPlay=${shouldPlay}, hasClip=${!!clip}, midiNotes=${midiNotes}, clipNotes=${clipNoteCount}, pitches=[${firstPitches}], absoluteStep=${absoluteStep}`);
      }
  
      // GESTOS HIPNÓTICOS (gestos-hipnoticos.js, publicados por compás en run-bar):
      //   bombo      → el kick calla el compás entero (lo demás sigue).
      //   tartamudeo → la percusión lee el paso `step % 4`: el primer tiempo, cuatro veces.
      //   redoble    → el kick dispara en TODOS los pasos desde el 8 aunque el patrón no lo
      //                pida, subiendo de fuerza (el DROP_GAP corta los últimos justo antes).
      const gestoHip = state.__gestoHipnotico;
      const pistaGestoHip = String(track || '').toLowerCase();
      const esPercusionHip = /^(kick|snare|hihat|clap|perc|tom)/.test(pistaGestoHip);
      if (gestoHip && gestoHip.tipo === 'bombo' && /^kick/.test(pistaGestoHip)) continue;
      //   ruptura    → el ESTALLIDO de la ruptura salvaje (plan-de-cancion.js): bombo, caja y palmada en
      //                los dieciséis pasos, la ametralladora; el charles tartamuda a corcheas (`step % 2`).
      const rupturaHip = Boolean(gestoHip && gestoHip.tipo === 'ruptura');
      //   medio-tiempo → la cara «descontrol» (descontrol.js): la percusión toca la PRIMERA MITAD de su compás estirada
      //                al compás entero —solo en los pasos pares, leyendo el paso step/2—. El bombo a negras pasa a caer
      //                en el 1 y el 3: el suelo se hunde a media velocidad sin que el tempo cambie, y vuelve de golpe.
      const medioTiempoHip = Boolean(gestoHip && gestoHip.tipo === 'medio-tiempo' && esPercusionHip);
      if (medioTiempoHip && step % 2 === 1) continue;
      const stepHip = (gestoHip && gestoHip.tipo === 'tartamudeo' && esPercusionHip) ? (step % 4)
        : (medioTiempoHip ? step / 2
          : ((rupturaHip && /^hihat/.test(pistaGestoHip)) ? (step % 2) : step));
      // LA CARTA DE LA SUBIDA O DEL PICO DE LOS DUROS (baraja-de-builds.js): calla un golpe o pone uno que el patrón no
      // trae (redoble, bombo que se aprieta, galope…). Se decide aquí, al sonar: la rejilla del compás la pisa el clip.
      // Con el mismo contrato, DELANTE de la baraja: el charles cruzado de la cara «descontrol» (descontrol.js) y el break de
      // rave del hard techno (break-de-rave.js). Donde suenan son el carácter de la canción, y la carta de pico de la baraja
      // (charles a corcheas…) les quitaba la mitad de los golpes (medido 11-22: el cruzado perdía los pasos impares). Solo
      // actúan en groove y pico, así que las subidas siguen siendo de la baraja.
      const golpeDeLaBaraja = esPercusionHip
        ? (window.CancionPartida?.golpe?.(pistaGestoHip, step, absoluteStep)
          ?? window.Descontrol?.golpe?.(pistaGestoHip, step, absoluteStep)
          ?? window.BreakDeRave?.golpe?.(pistaGestoHip, step, absoluteStep)
          ?? window.ElementoDelDrop?.golpe?.(pistaGestoHip, step, absoluteStep)
          ?? window.BarajaDeBuilds?.golpe?.(pistaGestoHip, step, absoluteStep)
          ?? null)
        : null;
      if (golpeDeLaBaraja === false) continue;
      // LA RAMPA DEL BUILD (rampa-de-build.js), también al sonar: la baraja de los duros, si decide, manda sobre ella.
      const golpeDeLaRampa = (esPercusionHip && golpeDeLaBaraja == null) ? window.RampaDeBuild?.golpe?.(pistaGestoHip, step, absoluteStep) : null;
      // `soloSiFalta`: el charles que subdivide añade los pasos que el patrón no trae; los que trae suenan como siempre.
      const golpeForzadoDeLaRampa = golpeDeLaRampa && Number.isFinite(golpeDeLaRampa.fuerza)
        && !(golpeDeLaRampa.soloSiFalta && shouldTrackPlayWithArrangement(track, stepHip, absoluteStep, playbackPatterns, state.muted, state.soloed))
        ? golpeDeLaRampa : null;
      const redobleHip = Boolean((gestoHip && gestoHip.tipo === 'redoble' && /^kick/.test(pistaGestoHip) && step >= STEPS / 2)
        || (rupturaHip && /^(kick|snare|clap)/.test(pistaGestoHip)) || golpeDeLaBaraja || golpeForzadoDeLaRampa);
      // El redoble se salta el PATRÓN, no el mute ni el solo: con «🎯 solo lo nuevo» (escucha.html) el bombo y la caja
      // de cada redoble y ruptura se colaban sobre la pista aislada (2026-10-16, «se oyen golpes de batería… como adornos»).
      if (redobleHip && (mutedHas(track, state.muted, state.channels?.[track])
        || soloBlocks(track, state.soloed, state.channels?.[track], state.channels))) continue;
      // Usar la función que considera el arrangement (con snapshot de patrones)
      if (!redobleHip && !shouldTrackPlayWithArrangement(track, stepHip, absoluteStep, playbackPatterns, state.muted, state.soloed)) continue;
      // ARREGLO DE BATERÍA POR FASE (drum-phase-mask.js, 2026-08-04): en electrónicos el
      // break se queda sin kick y la intro sin caja — la dramaturgia que los perfiles de
      // fase declaraban ("break→STRIP, el kick fuera") y el rewrite nunca aplicaba al core.
      // Gate interno estricto (solo electrónica bajo AutoDJ);
      // MATERIAL CAPTURADO: el gate de fase NO se le aplica. El patrón de un clip
      // capturado se escribió leyendo lo que sonó, o sea CON el veto de fase ya
      // horneado dentro. Volver a pasarlo por el gate lo vetaría dos veces: el break
      // que el usuario se quedó perdería golpes cada vez que la fase del directo
      // cambiara, y su canción sonaría distinta en cada pasada. Lo capturado es fijo.
      const clipDePercusionCapturado = typeof window.esClipReescribiblePorElMotor === "function"
        && typeof getActiveArrangementClipForTrack === "function"
        ? (() => { const c = getActiveArrangementClipForTrack(track, absoluteStep);
                   return c && !window.esClipReescribiblePorElMotor(c) && window.esClipDelMotor(c); })()
        : false;
      if (!clipDePercusionCapturado
          && typeof window.drumPhaseGate === "function" && !window.drumPhaseGate(track, step, absoluteStep)) continue;
      if (window.__radioTrace && window.__RADIO_RENDER_OFFLINE === true) {
        const k = String(track || '').toLowerCase();
        window.__radioTrace.should = window.__radioTrace.should || {};
        window.__radioTrace.should[k] = (window.__radioTrace.should[k] || 0) + 1;
      }
      // SUPRESIÓN de PISTAS DE BLUEPRINT AJENAS al género: leftovers de otro género con su instrumento
      // pegado (p.ej. pad=organ, keys=pluck, arp=kalimba en FLAMENCO, que es DESNUDO) que SOBREVIVEN a la
      // poda de ensure-composer-tracks y suenan ENCIMA de la guitarra → el ÓRGANO del pad sonaba a "PIANO".
      // Mismo criterio que esa poda (KNOWN_BLUEPRINT_TRACKS que NO están en el blueprint del género actual),
      // pero aplicado en la REPRODUCCIÓN (red definitiva). Cacheado por género. Opt-out: SUPPRESS_FOREIGN_TRACKS=false.
      // BYPASS en TRANSICIÓN y FUSIÓN: en pleno crossfade/fusión las capas del género secundario o las
      // colas del saliente son LEGÍTIMAS — cortarlas en seco sonaría a tijeretazo. El guard solo actúa
      // en estado estable. Además el set válido incluye el blueprint del género SECUNDARIO si hay blend.
      if (window.SUPPRESS_FOREIGN_TRACKS !== false && state.autoComposerEnabled
          && !window.__genreCrossfadeActive
          && !(window.GenreTransition && typeof window.GenreTransition.isInProgress === "function" && window.GenreTransition.isInProgress())) {
        const secundarioSup = String(state.autoComposerSecondaryGenre || "none");
        const generoSup = String(state.autoComposerGenre || "") + "|" + secundarioSup;
        // KNOWN_SUP se crea AQUÍ (antes del bloque de caché): la construcción del set válido lo
        // necesita para consultar el mapa del género; si se creara después, la 1ª pasada lo perdía.
        const KNOWN_SUP = window.__KNOWN_SUP_TRACKS || (window.__KNOWN_SUP_TRACKS = new Set([
          "pad", "chords", "synth_stab", "stab", "reese", "bass_synth", "arp", "melody",
          "keys", "brass", "guitar_lead", "guitar_rhythm", "lead", "strings", "oud_backing",
          "synth_pad", "organ", "ney", "winds", "flute",
          // ESTAS TRES FALTABAN (2026-08-31). Son listas GEMELAS —esta y
          // KNOWN_BLUEPRINT_TRACKS de ensure-composer-tracks— y el comentario de aquella
          // dice "el mismo criterio", pero divergían: `texture` y `bass_mid` se añadieron
          // allí el 25 de agosto creyendo que con eso las veía también esta red ("sin la
          // entrada aquí, ni esta poda ni la red de SUPPRESS_FOREIGN_TRACKS los ven"), y
          // son DOS listas distintas. `perc` llevaba divergiendo desde antes. Resultado:
          // la red de REPRODUCCIÓN —la definitiva, la que caza lo que sobrevive a la
          // poda— era ciega a las tres.
          "texture", "bass_mid", "perc",
        ]));
        if (window.__supGeneroCache !== generoSup) {
          window.__supGeneroCache = generoSup;
          const bpSup = [];
          try {
            if (typeof window.getAutoDjComposerTrackBlueprints === "function") {
              bpSup.push(...(window.getAutoDjComposerTrackBlueprints(state.autoComposerGenre) || []));
              if (secundarioSup !== "none") bpSup.push(...(window.getAutoDjComposerTrackBlueprints(secundarioSup) || []));
            }
            if (typeof window.getAutoDjFoundationTrackBlueprints === "function") bpSup.push(...(window.getAutoDjFoundationTrackBlueprints(state.autoComposerGenre) || []));
          } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          const validSup = new Set(bpSup.map((entry) => String((entry && entry.id) || "").toLowerCase()));
          // El blueprint NO es la única verdad: el MAPA de instrumentos del género define qué pistas
          // quiere tocar (ingravidez/órbita tocan por arp/keys/guitar_rhythm y su blueprint es el
          // DEFAULT de 4 → el guard las SILENCIABA: "al dar play no suena nada"). Toda pista con
          // instrumento definido (no-null) en el mapa del género es VÁLIDA.
          try {
            if (typeof window.getGenreTrackInstrument === "function" && window.__KNOWN_SUP_TRACKS) {
              for (const pistaMapa of window.__KNOWN_SUP_TRACKS) {
                if (validSup.has(pistaMapa)) continue;
                // CAPAS DE BAJO SYNTH (bass_synth/reese, 2026-08-26): estas dos solo valen
                // si el mapa las declara EXPLÍCITAMENTE — el resolutor tiene fallback por
                // patrón/electrónico y con él una bass_synth LEFTOVER de otro género pasaba
                // por "declarada" en fusión (blueprint sin bass_synth a propósito: dos
                // graves). Las legítimas ya entran arriba por el blueprint (bpSup).
                if (pistaMapa === "bass_synth" || pistaMapa === "reese") {
                  const mapaExplicito = window.GENRE_TRACK_INSTRUMENTS
                    && window.GENRE_TRACK_INSTRUMENTS[String(state.autoComposerGenre || "").toLowerCase()];
                  if (!(mapaExplicito && Object.prototype.hasOwnProperty.call(mapaExplicito, pistaMapa))) continue;
                }
                if (window.getGenreTrackInstrument(state.autoComposerGenre, pistaMapa)) validSup.add(pistaMapa);
              }
            }
            // Órbita además fija sus pistas de apoyo en ORBITA_TRACK_INSTRUMENTS.
            if (typeof window.isIngravidezOrbitaMode === "function" && window.isIngravidezOrbitaMode() && window.ORBITA_TRACK_INSTRUMENTS) {
              for (const pistaOrb of Object.keys(window.ORBITA_TRACK_INSTRUMENTS)) validSup.add(String(pistaOrb).toLowerCase());
            }
          } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          window.__supValidTracks = validSup;
        }
        if (window.__supValidTracks && window.__supValidTracks.size > 0) {
          const trackSup = String(track).toLowerCase();
          if (KNOWN_SUP.has(trackSup) && !window.__supValidTracks.has(trackSup)) continue;
        }
      }
      if (!shouldTriggerByProbability(state.channelProbability[track])) continue;
      // PODA TÉRMICA DE DENSIDAD (móvil, la fija el governor bajo ahogo sostenido —
      // window.MOBILE_DENSITY_RELIEF < 1): un teléfono que se calienta pierde 30-50% de
      // CPU sostenible a los minutos; capar VOCES ya compuestas suena entrecortado, así
      // que aquí se ralea el RELLENO de forma DETERMINISTA (hihat/perc en semicorcheas
      // impares fuera; kick/snare/clap intactos = el esqueleto del groove no se toca).
      // Determinista = "menos denso", nunca "roto".
      {
        const reliefDensidad = Number(window.MOBILE_DENSITY_RELIEF);
        if (Number.isFinite(reliefDensidad) && reliefDensidad < 1 && (step % 2) === 1) {
          const trackRelief = String(track).toLowerCase();
          if (trackRelief.indexOf("hihat") === 0 || trackRelief === "perc" || trackRelief === "shaker") continue;
        }
      }

      const stepTimingResult = getStepTiming(time, step, state.humanize, state.swing, stepDur);
      // El anti-pasado del planificador va ANTES de los desplazamientos, y la plantilla y el jitter pueden ser
      // negativos: tras un retraso devolvían la nota al pasado, con la envolvente ya terminada. Se repite aquí.
      const playTime = Math.max(stepTimingResult.time, audioCtx.currentTime + 0.003);
      const velocity = stepTimingResult.velocity;
      // Suelo de ganancia por sección. Antes era 0.7 plano para TODOS → el contraste
      // verso↔estribillo de la batería quedaba en ~2-3 dB ("todo igual de intenso, sin
      // forma"). Lo bajamos a 0.5 para que el verso/intro/break sea un VALLE real frente
      // al estribillo, EXCEPTO el kick (marca el pulso: suelo más alto para que no
      // desaparezca). Ajuste en vivo: window.SECTION_GAIN_FLOOR.
      const rawLevelMul = arrangementGain?.[track] ?? 1;
      let levelMul = window.nivelDeSeccionParaPista(track, rawLevelMul, arrangement?.name);
      // La segunda parte de la canción partida pesa toda ella: su bajo no baja con la sección (cancion-partida.js, 12-23).
      if (levelMul > 0 && levelMul < 1 && /^bass/.test(track) && window.CancionPartida?.enLaSegundaParte(Math.floor(absoluteStep / STEPS))) levelMul = 1;
      const busMul = getBusPlaybackMultiplier(getTrackBus(track));
      const channelVolume = clamp(Number(state.channels?.[track]?.volume ?? 1), 0, 1);
      const channelPan = clamp(Number(state.channels?.[track]?.pan ?? 0), -1, 1);
      // RESPIRACIÓN DEL FILTRO (2026-08-15): ciclo lento de 19-41 s que ondula el cutoff
      // alrededor del valor del canal, para que el timbre no sea idéntico minuto tras
      // minuto ("todas las canciones suenan con el mismo filtro"). Es un DELTA sumado en
      // la lectura, no una escritura: `filterCutoff` tiene cinco escritores y todos
      // conservan el mando sobre el valor base. Solo se mueve en electrónicos/urbanos y
      // nunca sobre un instrumento acústico — lo decide deltaCutoffContinuo.
      const cutoffBase = Number(state.channels?.[track]?.filterCutoff ?? 12000);
      const respiracionCutoff = (typeof window.deltaCutoffContinuo === 'function')
        ? window.deltaCutoffContinuo(track, (audioCtx ? audioCtx.currentTime : 0)) : 0;
      // FIRMA DE FILTRO (2026-08-25): el gancho tímbrico por canción — gesto rítmico de
      // cutoff que reaparece en el compás-firma de cada frase. Delta determinista por
      // (canción, paso), mismo contrato que la respiración. Ver continuous-automation.js.
      const firmaCutoff = (typeof window.deltaCutoffFirma === 'function')
        ? window.deltaCutoffFirma(track, cutoffBase) : 0;
      const channelFilter = Math.max(120, Math.min(18000, cutoffBase + respiracionCutoff + firmaCutoff));
      if (levelMul <= 0 || busMul <= 0 || channelVolume <= 0) {
        // Salida con motivo (2026-10-01): era la única puerta entre «debería» y el disparo que
        // callaba sin dejar rastro en la sonda de radio (reggae: brass should 82 · trigger 0).
        if (typeof window.traceRadioSalida === 'function') {
          window.traceRadioSalida(String(track).toLowerCase(), levelMul <= 0 ? 'nivel-de-seccion-cero' : (busMul <= 0 ? 'bus-a-cero' : 'canal-a-cero'));
        }
        continue;
      }
      let finalPlayTime = playTime;
      // NO multiplicar por channelVolume aquí: el volumen del canal YA se aplica aguas
      // abajo en triggerArrangementTrackStep (drumMixVolume para drums, trackVolume para
      // el one-shot melódico) y/o en el nodo channels[track].gain. Incluirlo también en la
      // velocity lo aplicaba DOS veces (cuadrático): un fader a 0.5 sonaba a ~0.25. Se
      // mantiene en el guard de arriba (channelVolume<=0 → skip por mute), no en el nivel.
      let finalVelocity = velocity * levelMul * busMul;
      if (redobleHip && rupturaHip) finalVelocity = Math.max(finalVelocity, 0.85) * (0.7 + 0.3 * step / Math.max(1, STEPS - 1));   // la ametralladora: fuerte desde el primero, y crece
      else if (golpeDeLaBaraja) finalVelocity = golpeDeLaBaraja.fuerza * (golpeDeLaBaraja.conNivelPropio ? 1 : levelMul) * busMul;
      else if (golpeForzadoDeLaRampa) finalVelocity = golpeForzadoDeLaRampa.fuerza * levelMul * busMul;
      else if (golpeDeLaRampa && Number.isFinite(golpeDeLaRampa.multiplicador)) finalVelocity *= golpeDeLaRampa.multiplicador;
      else if (redobleHip) finalVelocity = Math.max(finalVelocity, 0.9) * (0.55 + 0.45 * (step - STEPS / 2) / Math.max(1, STEPS / 2 - 1));
      const grooveAdjusted = applyAutoComposerGenreGroove(track, step, finalPlayTime, finalVelocity, stepDur);
      finalPlayTime = grooveAdjusted.playTime;
      finalVelocity = grooveAdjusted.velocity;
      const sectionAdjusted = applyAutoComposerSectionMicrotiming(track, step, finalPlayTime, finalVelocity, stepDur, sectionFeel, arrangement?.name || "loop");
      finalPlayTime = sectionAdjusted.playTime;
      finalVelocity = sectionAdjusted.velocity;
      finalVelocity = clamp(finalVelocity * getAutoComposerDrumFillVelocityMul(track, step), 0.05, 1.45);
      if (lowEndGuardMul < 1 && isBassLikeTrack(track, state.channels?.[track]?.instrument)) {
        finalVelocity = clamp(finalVelocity * lowEndGuardMul, 0.05, 1.15);
      }
  
      // (La poda térmica de MICRO-NOTAS melódicas vive en track-step-trigger, donde está
      // la velocity/duración REAL de cada nota del clip — aquí solo la del patrón.)
      if (sidechainSourcesSet.has(track)) sidechainTriggered = true;
      // trackMix.volume debe ser el fader de PISTA del arrangement (state.mix), NO el
      // channelVolume otra vez: track-step-trigger ya multiplica por
      // state.channels[track].volume (channelVolumeLive) → pasarlo aquí lo aplicaba AL
      // CUADRADO. Síntomas cazados en vivo: faders de respuesta exagerada/no lineal
      // ("ni se suben ni se bajan, no las controlas") y subidas de sección
      // desproporcionadas (canal 0.6→0.8 sonaba +78% en vez de +33% = "entra suave y
      // luego se sube"). El pan/filter del canal se mantienen (track-step-trigger no
      // les aplica doble).
      const arrangementTrackFaderVolume = clamp(Number(state.mix?.[track]?.volume ?? 1), 0, 1);
      triggerArrangementTrackStep(
        track,
        stepHip,
        finalPlayTime,
        finalVelocity,
        stepDur,
        absoluteStep,
        { pan: channelPan, volume: arrangementTrackFaderVolume, filter: channelFilter },
      );

      // REDOBLES SOBRE EL GOLPE (charles de trap/drill, caja de jungle/dnb/breakbeat): si hay y de cuántos golpes lo
      // decide redobles-de-patron.js al componer el compás; aquí salen de la hora y la fuerza de ESTE golpe. Aditivos
      // y NO en móvil (voces extra que el tier bajo no aguanta).
      const redobleDelGolpe = !IS_MOBILE_DEVICE && window.__NGM_REAL_MOBILE !== true && window.GolpesDelCompas
        ? window.GolpesDelCompas.delPaso('redobles', absoluteStep).find((redoble) => redoble.pista === track) : null;
      if (redobleDelGolpe) {
        const delCharles = redobleDelGolpe.decae === 'charles';
        for (let subGolpe = 1; subGolpe < redobleDelGolpe.golpes; subGolpe += 1) {
          const tiempoDelRedoble = finalPlayTime + (stepDur * subGolpe) / redobleDelGolpe.golpes;
          // Decae hacia el final del redoble.
          const fuerzaDelRedoble = delCharles
            ? clamp(finalVelocity * (0.82 - 0.10 * subGolpe), 0.05, 1.2)
            : clamp(finalVelocity * (0.78 - 0.08 * subGolpe), 0.05, 1.15);
          triggerArrangementTrackStep(
            track, step, tiempoDelRedoble, fuerzaDelRedoble, stepDur, absoluteStep,
            { pan: channelPan, volume: arrangementTrackFaderVolume, filter: channelFilter },
          );
        }
      }
    }
    applyAutoComposerSnareGhost(step, time, stepDur, arrangementGain, sectionFeel);
    applyAutoComposerCadenceDrumHits(step, time, stepDur, arrangementGain, sectionFeel);
    // Sweetener latino (maracas + campana) encima de la conga/bongó en salsa/latin.
    if (typeof triggerLatinSweetener === "function") triggerLatinSweetener(step, time);

    // PLATOS Y TOMS DE LA BANDA y el platazo de crossover: QUÉ suena lo decide platos-y-toms-de-banda.js al componer el
    // compás (golpes-del-compas.js, 2026-11-06); aquí solo se mezcla.
    // GOBIERNO DE MEZCLA (cazado con spy headless 2026-07-08): estos hits iban con velocity fija al input del canal SIN
    // consultar mute/volumen del mixer; en synthwave se midieron 29 toms + 10 crashes en 20 s a −20 dB de pico que
    // NINGÚN fader podía bajar. El mixer manda: el mute corta y el volumen del canal escala (crash/ride suenan por el
    // canal hihat, el tom por el de snare — mismos canales a cuyos inputs disparan). Y el SOLO también (2026-10-16): con
    // «🎯 solo lo nuevo» de escucha.html los platillos y los toms de banda seguían sonando sobre la pista aislada.
    const golpesDePlatos = !IS_MOBILE_DEVICE && window.GolpesDelCompas ? window.GolpesDelCompas.delPaso('platos-y-toms', absoluteStep) : [];
    if (golpesDePlatos.length) {
      const hihatChannelLive = state.channels?.hihat;
      const snareChannelLive = state.channels?.snare;
      const hihatVolumeLive = clamp(Number(hihatChannelLive?.volume ?? 0.8), 0, 1);
      const snareVolumeLive = clamp(Number(snareChannelLive?.volume ?? 0.8), 0, 1);
      const hihatSuena = !hihatChannelLive?.muted && !soloBlocks('hihat', state.soloed, hihatChannelLive, state.channels);
      const snareSuena = !snareChannelLive?.muted && !soloBlocks('snare', state.soloed, snareChannelLive, state.channels);
      for (const golpe of golpesDePlatos) {
        if ((golpe.pieza === 'crash' || golpe.pieza === 'platazo') && hihatSuena && typeof triggerCrashCymbal === "function") {
          triggerCrashCymbal(time, hihatVolumeLive);
        } else if (golpe.pieza === 'ride' && hihatSuena && typeof triggerRideCymbal === "function") {
          triggerRideCymbal(time, 0.8 * (arrangementGain?.hihat ?? 1) * hihatVolumeLive);
        } else if (golpe.pieza === 'tom' && snareSuena && typeof triggerTom === "function") {
          const target = (channels?.snare?.input) || masterBus || audioCtx.destination;
          triggerTom(audioCtx, target, time, golpe.fuerza * (arrangementGain?.snare ?? 1) * snareVolumeLive, golpe.tipo);
        }
      }
    }
  
    window.RiffDeBajoDeCancion?.baterista?.tocar(absoluteStep, time);

    if (sidechainTriggered) pumpSidechain(channels.bass.sidechainGain, time, state.sidechain, stepDur);
    // EL BAJO COMPUESTO NO BOMBEABA (2026-10-20, «el bombo parece tener menos importancia de la que debería»).
    // La línea de arriba hunde `channels.bass`, que solo lleva el bajo del secuenciador por paso; el bajo de
    // house/trance/acid/psy/goa es un clip (bass-electric por sampler, o sub/acid/reese por
    // BASS_SINTETICO_TOCA_SU_CLIP) que sale por trigger-one-shot y vive en canalesMelodicosActivos con
    // __pista 'bass', y ni PISTAS_COLCHON_QUE_BOMBEAN ni la voz lo incluyen: el bombo y el bajo sonaban a la
    // vez sin turnarse, que es justo lo que separa una base de club de un bajista con batería. Medido en el bus
    // de música del render: cresta 17,5 dB (el máster solo se come 3,5). Aquí la pareja bombo+bajo se turna de
    // verdad en los géneros que viven del pump. Knob: window.BAJO_DE_CLUB_BOMBEA = false.
    if (sidechainTriggered && window.BAJO_DE_CLUB_BOMBEA !== false && typeof window.canalesMelodicosActivos === "function"
        && GENEROS_CUYO_BAJO_BOMBEA.test(String(state.autoComposerGenre || "").toLowerCase())) {
      const canalesDelBajoCompuesto = window.canalesMelodicosActivos({ todos: true });
      for (let i = 0; i < canalesDelBajoCompuesto.length; i += 1) {
        const canalDelBajo = canalesDelBajoCompuesto[i];
        if (canalDelBajo && canalDelBajo.__pista === "bass" && canalDelBajo.sidechainGain) {
          pumpSidechain(canalDelBajo.sidechainGain, time, state.sidechain, stepDur);
        }
      }
    }

    // ══════════════════════════════════════════════════════════════════════════════════════
    // EL PUMP DE LA ELECTRÓNICA NO EXISTÍA FUERA DE LA FUSIÓN (2026-07-31)
    // ──────────────────────────────────────────────────────────────────────────────────────
    // Oído del usuario, en techno: "el instrumento suena mucho más alto que el resto… lo que
    // molesta es que TAPA la percusión y todo lo demás". Y es la misma queja que "en los
    // electrónicos parece no haber percusión": no es que la batería falte, es que una línea de
    // sinte densa y brillante se le sienta encima.
    //
    // Hasta aquí, el único canal que cedía al kick era el BAJO (la línea de arriba). El duck de
    // las capas armónicas y de sinte SÍ estaba implementado —justo debajo— pero gateado a que
    // haya FUSIÓN de géneros activa. O sea que en un techno normal, que es cuando más falta
    // hace, no lo tocaba nadie. El comentario del bloque de fusión lo dice él mismo: "el pump
    // 4x4 es el sello del mundo electrónico". Lo era en todas partes menos donde vive.
    //
    // Esto no es bajar un fader: es el gesto de producción que DEFINE el género. El kick abre
    // un hueco de unos milisegundos en las capas melódicas en cada golpe, y por ese hueco es
    // por donde la percusión se oye. Bajar el sinte sin más lo dejaría flojo Y seguiría tapando.
    //
    // Profundidad a poco más de la mitad de la del bajo: el grave desaparece bajo el kick porque
    // comparten banda, las melódicas solo tienen que apartarse. Con el sidechain por defecto
    // (0,75) el duck de las melódicas queda en ~−4 dB por golpe, audible pero sin bombear.
    // Se salta si hay fusión (el bloque de abajo ya se encarga y no queremos duplicar el duck).
    // Knobs: window.PUMP_MELODICO = false lo apaga · PUMP_MELODICO_PROFUNDIDAD (def 0,55).
    // ══════════════════════════════════════════════════════════════════════════════════════
    // DOS LISTAS (2026-08-27, cazado con trazarGanancia: lead a fader −11,7 dB y hasta
    // −32,9 — la profundidad de club 0.80/0.85 hundía TAMBIÉN a la voz, y a 4/4 el duck
    // no se recupera entre kicks → "todo bajo y plano"). El colchón bombea fuerte (ese
    // es el gesto de club); la VOZ cede solo el −4 dB sutil de siempre (0.55 fijo).
    const PISTAS_COLCHON_QUE_BOMBEAN = ["keys", "pad", "synth_pad",
      "organ", "chords", "arp", "strings", "synth_stab"];
    const PISTAS_VOZ_QUE_CEDEN_SUAVE = ["instrument", "lead", "melody"];
    if (sidechainTriggered) {
      const fusionViva = (typeof getGenreFusion === "function") ? getGenreFusion() : null;
      const hayFusion = !!(fusionViva && fusionViva.active && fusionViva.fusionStrength > 0.05);
      const familia = (typeof window.getGenreFamily === "function")
        ? window.getGenreFamily(state.autoComposerGenre) : null;
      if (!hayFusion && (familia === "electronic" || familia === "urban")) {
        // FUSIÓN A PROFUNDIDAD DE CLUB (oído 08-27: "el pad suena raro todo el rato, no
        // arranca… parece que la música está lenta"): el duck genérico de 0.55 deja el
        // colchón plano — y un pad sostenido sin bombeo es ambient, no baile. El pump
        // fuerte convierte el pad en gesto RÍTMICO (respira con cada kick) sin tocar su
        // volumen ni su timbre. Knob: window.FUSION_PUMP_PROFUNDIDAD (def 0.85).
        const generoPump = String(state.autoComposerGenre || "").toLowerCase();
        const esFusionNativa = generoPump === "fusion";
        // "Creo que eso pasa en más géneros" (oído 08-27): el mismo duck tímido dejaba
        // el colchón plano en TODO el club 4/4 — no solo en fusión. Los géneros que
        // VIVEN del pump entran a profundidad de club; los que respiran de otra manera
        // (lofi/triphop/downtempo/ambient, los urbanos) se quedan en el 0.55 sutil.
        const GENEROS_DE_PUMP_FUERTE = /^(house|deephouse|techhouse|techno|hardtechno|trance|goa|psytrance|edm|gabber|hardcore|industrial|acid|dark|synthwave|dubstep|drumandbass|dnb|breakbeat|jungle|minimal|raggamuffin|electro)$/;   // +electro (check:gemelas 08-28: tenía el barrido de filtro de club sin el bombeo que lo acompaña) // +minimal (¡el que más vive del pump!) y raggamuffin (caza gemelas 08-28)
        const profundidadBase = esFusionNativa
          ? (Number.isFinite(Number(window.FUSION_PUMP_PROFUNDIDAD))
            ? Math.max(0, Math.min(1, Number(window.FUSION_PUMP_PROFUNDIDAD))) : 0.85)
          : (GENEROS_DE_PUMP_FUERTE.test(generoPump) ? 0.80 : 0.55);
        const profundidad = Number.isFinite(Number(window.PUMP_MELODICO_PROFUNDIDAD))
          ? Math.max(0, Math.min(1, Number(window.PUMP_MELODICO_PROFUNDIDAD))) : profundidadBase;
        // EL TRANCE RESPIRA A NEGRAS (2026-09-24, comparado con seis temas de trance y progresivo de
        // netlabels CC: bombeo a negra 21-38 dB en ellos, 13 dB en el nuestro). El pump de club cabe
        // en UN paso (recupera en <0,1 s) y hunde −4 dB: sirve para abrir hueco al bombo, no para
        // el "respirar" que define el trance y el progresivo, donde el colchón se hunde 9-10 dB y
        // vuelve despacio durante casi todo el tiempo. Aquí: ventana de casi un tiempo (3,6 pasos)
        // y cantidad 0,75 (suelo 0,34). Solo el colchón; la voz sigue cediendo lo sutil.
        // Knobs: TRANCE_RESPIRA = false · TRANCE_RESPIRA_CANTIDAD (def 0,75).
        const recetaPump = (state.autoComposerSongRecipe || {});
        // …Y TODA CARA QUE CANTA EN ONDA (2026-10-11, el usuario en house: «más potencia y pegada», «más en onda»): el
        // acorde tenido que respira con cada bombo ES la onda, y el hueco que abre es la pegada del bombo. Antes solo por
        // nombre (progressive); house peak, trance anthem, edm festival… se quedaban con el duck corto de club.
        const respiraANegras = generoPump === "trance" || String(recetaPump.name || "") === "progressive"
            || (window.FRASEO_EN_ONDA !== false && recetaPump.fraseo === "onda");
        const cantidad = respiraANegras
          ? Math.max(0, Math.min(0.85, Number.isFinite(Number(window.TRANCE_RESPIRA_CANTIDAD)) ? Number(window.TRANCE_RESPIRA_CANTIDAD) : 0.75))
          : Math.max(0, Math.min(0.85, (Number(state.sidechain) || 0) * profundidad));
        const ventanaDelBombeo = respiraANegras ? stepDur * 3.6 : stepDur;
        const cantidadVoz = Math.max(0, Math.min(0.85, (Number(state.sidechain) || 0) * 0.55));
        if (cantidad > 0.02) {
          bombearPistasMelodicas(PISTAS_COLCHON_QUE_BOMBEAN, time, cantidad, ventanaDelBombeo);
          bombearPistasMelodicas(PISTAS_VOZ_QUE_CEDEN_SUAVE, time, cantidadVoz, stepDur);
        }
      }
    }

    // FUSIÓN banda×electrónico: el "pump" 4x4 es el sello del mundo electrónico. Además
    // del bajo (arriba), en cada kick duckeamos las capas ARMÓNICAS/synth (keys/pad/
    // organ/arp/strings/stab) para que "respiren" como en techno/house — pero NUNCA las
    // guitarras ni la batería real (ahí el pump suena artificial/antinatural). La
    // profundidad la dosifica el slider (fusionStrength). Reusa pumpSidechain y el
    // sidechainGain por canal (libre); se autorrecupera dentro del step.
    if (sidechainTriggered && typeof getGenreFusion === "function") {
      const fusionForPump = getGenreFusion();
      if (fusionForPump.active && fusionForPump.fusionStrength > 0.05) {
        // Respiración: el pump sigue el plan de la fusión (getFusionLayerAllowance) —
        // descansa en break/outro y su profundidad la modula la receta de canción.
        const fusionPumpAllowance = (typeof getFusionLayerAllowance === "function")
          ? getFusionLayerAllowance("pump", state.autoComposerMacroPhase)
          : 1;
        const fusionPumpAmount = Math.max(0, Math.min(0.85,
          (Number(state.sidechain) || 0.4) * fusionForPump.fusionStrength * fusionPumpAllowance));
        if (fusionPumpAmount > 0.02) {
          const fusionPumpTracks = ["keys", "pad", "synth_pad", "organ", "chords", "arp", "strings", "synth_stab"];
          bombearPistasMelodicas(fusionPumpTracks, time, fusionPumpAmount, stepDur);
        }
      }
    }

    // Riff Sequencer: disparar notas de riffs activos
    triggerActiveRiffs(step, time, stepDur, arrangementGain);
  
    playClipStep(step, time, stepDur, arrangementGain, arrangement?.name || "loop");
    syncAuxInstrumentsToClip(step, time, stepDur);
  
    // Sincronizar Mixer para mostrar instrumentos de los clips que suenan
    if (typeof syncMixerLiveInstrumentsIfNeeded === "function") {
      syncMixerLiveInstrumentsIfNeeded();
    }
  
    drawPlayhead(step);
  }

  window.scheduleNote = scheduleNote;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] scheduleNote cargado');
})();
