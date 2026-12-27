/**
 * AUTO-MIGRATED: triggerClap (Fase 3)
 */
(function() {
  'use strict';

  function triggerClap(ctx, channelGain, time, velocity = 1) {
    // DEDUP anti-doble (igual que snare/darbuka): varias fuentes del AutoDJ pueden
    // disparar el clap en el mismo instante → se duplica/satura. Ignorar el segundo a <48ms.
    const nowClapT = Number(time) || 0;
    if (triggerClap._lastTime !== undefined && Math.abs(nowClapT - triggerClap._lastTime) < 0.048) return;
    triggerClap._lastTime = nowClapT;
    // KIT POR GÉNERO (2026-07-31, mismo fantasma que snare/hat): en móvil el worklet no
    // atiende y la síntesis nativa ignoraba el kit. Aquí SOLO el volume del preset — el
    // pitch/decay del clap no se tocan sin A/B (el bandpass por micro-hit es timbre,
    // advertencia documentada).
    const kitClap = (state.drumSounds && state.drumSounds.clap) || {};
    // En la familia del techno la canción afina su palmada (base-compuesta.js, 12-27); fuera, la de siempre.
    const palmadaDeLaCancion = window.BaseCompuesta?.kitDeSintesis?.('clap', kitClap) || null;
    if (Number.isFinite(Number(kitClap.volume))) {
      // CERO ES CERO (regla anti-resucitador): el suelo 0.2 es "mínimo audible", no
      // "mínimo obligatorio" — un kit que pida clap 0 significa que este género no
      // lleva clap, no que lo quiera bajito.
      if (Number(kitClap.volume) <= 0) return;
      velocity = velocity * clamp(Number(kitClap.volume), 0.2, 1.5);
    }
    // En arabic el clap NO es percusión árabe: la darbuka lleva el acento (Tak).
    // Sin esto sonaba un clap SINTÉTICO acoplándose y TAPANDO la darbuka (antes
    // ni pasaba por aquí: kick/snare/hat sí, el clap no). maybeTriggerArabicDrum
    // ('clap') lo suprime → solo suena la darbuka. Debe ir ANTES del worklet.
    // channelGain al 4º argumento (2026-08-17): estas funciones lo declaran y NINGÚN
    // llamador lo pasaba → quedaba `undefined` y la percusión real salía por el bus de
    // batería, saltándose fader, mute/solo, pan e inserts del canal que sustituye.
    if (typeof maybeTriggerArabicDrum === "function" && maybeTriggerArabicDrum("clap", time, velocity, channelGain)) {
      return;
    }
    // En salsa/latin el clap sintético tampoco va (la sección es conga/bongó): suprimir.
    if (typeof maybeTriggerLatinDrum === "function" && maybeTriggerLatinDrum("clap", time, velocity, channelGain)) {
      return;
    }
    // Notas compartidas (05-10, src/mando/notas-compartidas.js): reparto de pistas o enlace a distancia.
    // DESPUÉS de los filtros (06-10, revisión): delante, el golpe viajaba aunque aquí no fuera a sonar
    // (deduplicado, el kit a 0, y los sustitutos de flamenco, celta, árabe o latino, que suenan
    // aquí: medido en la segunda revisión, delante viajaba una caja o una palma que ese estilo no tiene).
    if (window.NotasCompartidas?.golpe('clap', time, velocity)) return;
    // KIT DE CLUB (2026-09-09): palmada con cola sampleada en house/trance/edm; false → síntesis.
    if (typeof realDrumsActiveNow === "function" && realDrumsActiveNow()
        && typeof triggerRealDrumSample === "function"
        && triggerRealDrumSample("clap", velocity, time)) return;
    const generoActual = String((window.state && window.state.autoComposerGenre) || "").toLowerCase();
    if (generoActual === "flamenco") {
      triggerFlamencoPalmas(ctx, channelGain, time, velocity);
      return;
    }
    // CLAP NO IDIOMÁTICO (07-21, oído "golpe seco fijo, igual en TODOS los géneros, alto,
    // en MÓVIL"): el clap synth (ruido corto ~1.8-2.2 kHz = "tac" seco) se sembraba en el
    // backbeat [4,12] IGUAL en todos los géneros (no hay clap real en el kit), y en móvil
    // va por síntesis NATIVA sin el nivelado del worklet = alto y expuesto. Pero las palmas
    // NO pegan en banda/folk/acústicos (rock/metal/jazz/blues/celta/orquesta no llevan
    // clap). El clap es idiomático solo en electrónicos/urbanos/pop. Suprimirlo fuera de
    // esos = mata el golpe que sonaba "en todos los géneros sin variar".
    if (/^(rock|hardrock|metal|punk|grunge|funkrock|blues|jazz|soul|funk|bossanova|celtic|celta|balkan|balkanbeats|gypsyswing|world|classical|orchestral|cinematic|newage|ambient|chillout|lofi|reggae|ska|country|folk)$/.test(generoActual)) {
      return;
    }
    // Usar worklet de síntesis en móvil si está disponible
    // MODO MÓVIL HONESTO / móvil real: síntesis NATIVA, no worklet (el worklet corre en el
    // hilo de audio = ax; petardea en géneros densos). Robusto al disfraz de escritorio.
    if (((!IS_MOBILE_DEVICE && window.HONEST_MOBILE_MODE !== true && window.__NGM_REAL_MOBILE !== true) || window.FORCE_DRUM_WORKLET === true) && drumSynthWorkletReady && triggerDrumViaWorklet("clap", time, velocity, { kit: palmadaDeLaCancion || undefined })) {
      return;
    }
    // Clap = 1 voz conceptual (aunque interno use 4 micro-hits). Antes reservaba
    // +4 voces saturando el pool y bloqueando kick/snare/hihat/bass hasta que
    // todos los hits liberaran. Con 1 voz reservada, solo contabilizamos el
    // decrement del ultimo hit (ver releaseVoice en el loop).
    // Render OFFLINE: ni cap del pool ni safety-timers — criterio por contexto
    // (ver el porqué completo en trigger-kick.js).
    const esCtxOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    const contarVozEnPool = !esCtxOffline;
    if (contarVozEnPool) {
      if (activeDrumVoiceCount >= runtimeMaxDrumVoices) return;
      activeDrumVoiceCount++;
    }
    // RADIO (oído 07-18 "claps repetitivos, muy altos, machacan en todos los géneros"):
    // en el render offline el clap suena SIN cap de voces (la cura de la percusión muda:
    // en vivo el governor tiraba golpes) y SIN el auto-nivelado por medidor del directo
    // → entraba a amplitud cruda, y es el único perc idéntico en todos los géneros (el
    // kit real no tiene pieza clap). Atenuación SOLO offline — NO se tiran golpes (eso
    // re-rompería la percusión muda). Knob: window.RADIO_CLAP_GAIN (def 0.5 escritorio).
    // En MÓVIL REAL más honda (0.35, 2026-08-01 "el clap sigue machacando"): el altavoz
    // del teléfono recorta el sub del kick/bajo y deja al clap (medios puros, 1.8-2.2 kHz
    // = justo donde el altavoz rinde) como ÚNICA percusión entera → domina la mezcla.
    const esMovilRealClap = window.__NGM_REAL_MOBILE === true
      || (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE === true);
    const atenuacionClapOffline = esCtxOffline
      ? (Number.isFinite(Number(window.RADIO_CLAP_GAIN)) ? Math.max(0, Number(window.RADIO_CLAP_GAIN)) : (esMovilRealClap ? 0.35 : 0.5))
      : 1;
  
    // ====== CLAP MEJORADO: más cuerpo y textura realista ======
    const noiseBuffer = ensureDrumNoiseBuffer(ctx, "clap");
  
    // Filtro compartido de reverb/room - crear nuevo para evitar inestabilidad
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = "peaking";
    roomFilter.frequency.value = 2200;
    roomFilter.gain.value = 1.2;
    roomFilter.Q.value = 0.4; // Q muy bajo para estabilidad
  
    // Crear micro-hits con timing humanizado - niveles reducidos para evitar saturación
    const hitTimings = [0, 0.008, 0.018, 0.028]; // 4 micro-hits
    const hitAmps = [0.16, 0.20, 0.24, 0.14]; // El tercero es el más fuerte
    const allFilters = []; // Para limpiar al final
  
    // LIBERACIÓN de la voz RESERVADA (1 sola), INDEPENDIENTE de que todos los micro-hits se creen: si
    // un hit lanza a mitad del bucle (createBiquadFilter/noise.start con t no finito…), el último no se
    // crea y su onended nunca llega → antes la voz quedaba reservada PARA SIEMPRE = fuga que ADELGAZA la
    // batería con el tiempo. Un único safety-timer garantiza el decrement pase lo que pase.
    let reservedVoiceReleased = false;
    const releaseReservedVoice = () => {
      if (reservedVoiceReleased) return;
      reservedVoiceReleased = true;
      try { roomFilter.disconnect(); } catch {}
      if (contarVozEnPool) activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
    };
    const reservedVoiceSafetyId = esCtxOffline ? 0 : programarLiberacionVoz(releaseReservedVoice, Math.max(0, (time - ctx.currentTime) * 1000) + 400);

    hitTimings.forEach((offset, n) => {
     try {
      const t = time + offset + (AzarDeAudio.tirar() * 0.003); // Humanización sutil
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
  
      // Crear filtros nuevos para cada hit (evita inestabilidad del pool)
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = (1800 + n * 200) * (palmadaDeLaCancion ? 2 ** (palmadaDeLaCancion.pitch / 12) : 1);
      bp.Q.value = 0.5; // Q bajo para estabilidad
  
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 900;
      hp.Q.value = 0.5;
  
      allFilters.push(bp, hp);
  
      // Crear nuevo gain para evitar inestabilidad por reutilización
      const gain = ctx.createGain();
      const amp = hitAmps[n] * velocity * atenuacionClapOffline;
      // LA FUGA DE LA PALMADA (2026-10-22): un GainNode nace a 1 y `setValueAtTime(0, t)` solo manda desde SU t. Con
      // el filtro de sala COMPARTIDO, el ruido del primer micro-golpe atravesaba a ganancia plena los de 8, 18 y 28 ms
      // hasta que llegaba su turno: un chasquido a ~3 kHz, el más fuerte de la batería, que NO dependía de la velocity
      // (medido en goa: velocity ×0,2 o casi 0 y la mezcla igual; desconectar el canal, 2-8 kHz −7 dB, justo hasta las
      // referencias). Era todo el brillo de más de goa. Knob: window.PALMADA_SIN_FUGA = false.
      if (window.PALMADA_SIN_FUGA !== false) gain.gain.value = 0;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.001);
      gain.gain.setTargetAtTime(amp * 0.4, t + 0.008, 0.015);
      gain.gain.setTargetAtTime(0.001, t + 0.04, 0.035);
  
      noise.connect(bp);
      bp.connect(hp);
      hp.connect(roomFilter);
      roomFilter.connect(gain);
      gain.connect(channelGain);
  
      noise.start(t);
      noise.stop(t + 0.12);

      // Cleanup de los nodos de ESTE hit (ya NO toca la voz reservada, que se libera aparte).
      const isLastHit = n === hitTimings.length - 1;
      let released = false;
      let safetyTimerId = 0;
      const releaseHitNodes = () => {
        if (released) return;
        released = true;
        if (safetyTimerId) { cancelarLiberacionVoz(safetyTimerId); safetyTimerId = 0; }
        try { noise.disconnect(); } catch {}
        try { bp.disconnect(); } catch {}
        try { hp.disconnect(); } catch {}
        try { gain.disconnect(); } catch {}
        // El último hit en terminar libera la voz reservada ANTES (mejor que esperar al safety-timer).
        if (isLastHit) { cancelarLiberacionVoz(reservedVoiceSafetyId); releaseReservedVoice(); }
      };
      noise.onended = releaseHitNodes;
      if (!esCtxOffline) safetyTimerId = programarLiberacionVoz(releaseHitNodes, Math.max(0, (time - ctx.currentTime) * 1000) + 200);
     } catch (error) { window.RedDeFallos?.anotar(error, 'trigger-clap.js · triggerClap'); /* un micro-hit falló: no rompe el bucle ni la voz reservada (el safety-timer la libera) */ }
    });
  }

  function triggerFlamencoPalmas(ctx, channelGain, time, velocity = 1) {
    // Render OFFLINE: ni cap del pool ni safety-timer — criterio por contexto
    // (ver el porqué completo en trigger-kick.js).
    const esCtxOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    const contarVozPalmasEnPool = !esCtxOffline;
    if (contarVozPalmasEnPool) {
      if (activeDrumVoiceCount >= runtimeMaxDrumVoices) return;
      activeDrumVoiceCount++;
    }

    const noiseBuffer = ensureDrumNoiseBuffer(ctx, "clap");
    const out = channelGain
      || (typeof drumsBus !== "undefined" ? drumsBus : null)
      || (typeof masterGain !== "undefined" ? masterGain : null);
    if (!out) {
      if (contarVozPalmasEnPool) activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
      return;
    }
    const v = Number(velocity) === 0 ? 0 : Math.max(0.08, Math.min(1.6, Number(velocity) || 1)); // cero es cero (la cura de kitClap.volume no cubría la velocity)
    const isAccent = v >= 0.78;
    const hits = isAccent
      ? [
          { dt: 0.000, amp: 0.22, pan: -0.10, bp: 1850, hp: 760 },
          { dt: 0.009, amp: 0.28, pan: 0.07, bp: 2350, hp: 880 },
          { dt: 0.019, amp: 0.18, pan: 0.16, bp: 3150, hp: 1040 },
        ]
      : [
          { dt: 0.000, amp: 0.16, pan: -0.05, bp: 2050, hp: 900 },
          { dt: 0.010, amp: 0.18, pan: 0.10, bp: 2750, hp: 1050 },
        ];
    const cleanupNodes = [];
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      for (let i = 0; i < cleanupNodes.length; i += 1) {
        try { cleanupNodes[i].disconnect(); } catch {}
      }
      if (contarVozPalmasEnPool) activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
    };
    const safetyId = esCtxOffline ? 0 : programarLiberacionVoz(release, Math.max(0, (time - ctx.currentTime) * 1000) + 280);

    hits.forEach((hit, idx) => {
      try {
        const t = time + hit.dt + (AzarDeAudio.tirar() * 0.0025);
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = hit.hp;
        hp.Q.value = 0.45;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = hit.bp + (AzarDeAudio.tirar() * 180 - 90);
        bp.Q.value = 0.72;
        const body = ctx.createBiquadFilter();
        body.type = "peaking";
        body.frequency.value = 620;
        body.Q.value = 0.8;
        body.gain.value = isAccent ? 2.2 : 1.2;
        const airTame = ctx.createBiquadFilter();
        airTame.type = "lowpass";
        airTame.frequency.value = isAccent ? 6200 : 5200;
        airTame.Q.value = 0.55;
        const gain = ctx.createGain();
        const pan = ctx.createStereoPanner();
        pan.pan.value = Math.max(-0.35, Math.min(0.35, hit.pan + (AzarDeAudio.tirar() * 0.08 - 0.04)));
        // Palmas flamencas: misma atenuación offline que el clap (ver arriba, RADIO_CLAP_GAIN,
        // con la dosis honda de móvil incluida).
        const esMovilRealPalmas = window.__NGM_REAL_MOBILE === true
          || (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE === true);
        const amp = hit.amp * v * (esCtxOffline
          ? (Number.isFinite(Number(window.RADIO_CLAP_GAIN)) ? Math.max(0, Number(window.RADIO_CLAP_GAIN)) : (esMovilRealPalmas ? 0.35 : 0.5))
          : 1);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.002, amp), t + 0.0018);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0008, amp * 0.22), t + 0.026);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + (isAccent ? 0.075 : 0.055));
        src.connect(hp);
        hp.connect(bp);
        bp.connect(body);
        body.connect(airTame);
        airTame.connect(gain);
        gain.connect(pan);
        pan.connect(out);
        cleanupNodes.push(src, hp, bp, body, airTame, gain, pan);
        src.start(t);
        src.stop(t + 0.09);
        if (idx === hits.length - 1) {
          src.onended = () => { cancelarLiberacionVoz(safetyId); release(); };
        }
      } catch (error) {
        window.RedDeFallos?.anotar(error, 'trigger-clap.js · triggerFlamencoPalmas');
        // Si falla una mano, la otra sigue; el safety libera la voz.
      }
    });
  }

  window.triggerClap = triggerClap;
  // Las palmas también de fuera (percusion-del-alma.js: el flamenco como alma pone su compás de palmas).
  window.triggerFlamencoPalmas = triggerFlamencoPalmas;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerClap cargado');
})();
