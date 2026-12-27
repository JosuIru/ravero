/**
 * AUTO-MIGRATED: triggerHat (Fase 3)
 */
(function() {
  'use strict';

  // Guard del ratchet de trap: evita que los subgolpes re-disparen rolls anidados.
  let hatRollEnCurso = false;
  let ultimoRollTime = -10;   // enfriamiento entre rolls (evita el caos en hats densos)

  function triggerHat(ctx, channelGain, time, velocity = 1, openness = 0) {
    // DEDUP anti-doble: varias fuentes del AutoDJ pueden disparar el hihat en el mismo
    // instante → se duplica/satura. Ventana CORTA (30ms) para no matar redobles rápidos
    // (semicorcheas reales van a >90ms) pero sí los golpes coincidentes (~0-10ms).
    const nowHatT = Number(time) || 0;
    if (triggerHat._lastTime !== undefined && Math.abs(nowHatT - triggerHat._lastTime) < 0.030) return;
    triggerHat._lastTime = nowHatT;
    // FLAMENCO: no tiene hi-hat (solo palmas + cajón) — suprimir (caza cualquier fuente).
    // channelGain al 4º argumento (2026-08-17): estas funciones lo declaran y NINGÚN
    // llamador lo pasaba → quedaba `undefined` y la percusión real salía por el bus de
    // batería, saltándose fader, mute/solo, pan e inserts del canal que sustituye.
    if (typeof maybeTriggerFlamencoDrum === 'function' && maybeTriggerFlamencoDrum('hihat', time, velocity)) return;
    // Notas compartidas (05-10, src/mando/notas-compartidas.js): reparto de pistas o enlace a distancia.
    // DESPUÉS de los filtros (06-10, revisión): delante, el golpe viajaba aunque aquí no fuera a sonar
    // (deduplicado, o el charles que flamenco no tiene).
    if (window.NotasCompartidas?.golpe('hihat', time, velocity, openness)) return;
    // Capa metálica del industrial: tic agudo ocasional (textura de máquina).
    if (typeof maybeLayerIndustrialMetal === 'function') {
      try { maybeLayerIndustrialMetal('hihat', time, velocity, channelGain); } catch (e) { window.RedDeFallos?.avisar(e, 'maybeLayerIndustrialMetal'); }
    }
    // Percusión auxiliar de ska/reggae (maracas/cowbell/güiro): su ruta natural
    // (maybeTriggerLatinDrum) solo corre en géneros latinos — aquí el hi-hat hace
    // de metrónomo de disparo. El módulo se auto-gatea por género y dedupa por step.
    if (typeof window.maybeTriggerLatinAux === 'function') {
      try { window.maybeTriggerLatinAux(time); } catch (e) { window.RedDeFallos?.avisar(e, 'maybeTriggerLatinAux'); }
    }
    // La tabla de asiandub y el bongó/djembé de jungle y fusión se disparaban aquí hasta el
    // 2026-09-25: solo sonaban donde sonaba el charles. Ahora los dispara run-sequencer-step con
    // su propio reloj; este camino queda solo como vuelta atrás (MANO_CON_RELOJ_PROPIO = false).
    const profile = getAutoComposerRhythmVoiceProfile();
    const finalVelocity = clamp(velocity * (profile.hatMetalMul || 1), 0.08, 1.25);
    // Usar worklet de síntesis en móvil si está disponible
    // Pasar openness para hi-hat abierto/cerrado (0=closed, 1=open)
    const safeOpenness = clamp(Number(openness) || 0, 0, 1);
    // HI-HAT ROLLS de trap/drill (auditoría 07-16): los bursts de 32avos/tresillos son
    // LA célula rítmica del género y la rejilla de 16 pasos no puede expresarlos →
    // ratchet: algunos hats disparan 1-2 subgolpes decrecientes dentro de su paso
    // (prob. baja en el compás, mayor en la zona de fill, steps 12-15). Knob de escape:
    // window.TRAP_HAT_ROLLS = false. PENDIENTE OÍR.
    if (!hatRollEnCurso) {
      const generoHat = String(state.autoComposerGenre || '').toLowerCase();
      if (generoHat === 'trap' || generoHat === 'drill') {
        const stepHat = Number(state.step) || 0;
        // DOMADO (feedback: "drill suena mal, mezclas raras"): con hats densos la prob
        // por golpe disparaba redobles a cada rato = caos. Mitad de probabilidad +
        // ENFRIAMIENTO de ~1 compás entre rolls → el roll vuelve a ser un adorno.
        const probRoll = (stepHat >= 12) ? 0.18 : 0.06;
        const tiempoHat = Number(time) || 0;
        const enfriado = (tiempoHat - ultimoRollTime) > 1.5;
        if (enfriado && AzarDeAudio.tirar() < probRoll) {
          ultimoRollTime = tiempoHat;
          const stepDurHat = (typeof stepDuration === 'function' && Number(stepDuration()) > 0)
            ? stepDuration() : 0.12;
          const esTresillo = AzarDeAudio.tirar() < 0.4;
          const nSub = esTresillo ? 2 : 1;                       // subgolpes EXTRA tras el principal
          const pasoSub = esTresillo ? stepDurHat / 3 : stepDurHat / 2;
          hatRollEnCurso = true;
          try {
            for (let k = 1; k <= nSub; k += 1) {
              triggerHat(ctx, channelGain, time + pasoSub * k, velocity * (1 - 0.22 * k), openness);
            }
          } finally { hatRollEnCurso = false; }
        }
      }
    }
    // Bodhrán real (celta): tipper (frame drum suave) en vez del hi-hat sintético.
    if (typeof maybeTriggerCelticDrum === 'function' && maybeTriggerCelticDrum(safeOpenness > 0.5 ? 'hihatOpen' : 'hihat', time, finalVelocity, channelGain)) return;
    // Darbuka real (árabe): riq sampleado (cerrado/abierto) en vez de sintetizar. Si
    // el banco no está cargado aún, devuelve false → seguimos con la síntesis.
    if (typeof maybeTriggerArabicDrum === 'function' && maybeTriggerArabicDrum(safeOpenness > 0.5 ? 'hihatOpen' : 'hihat', time, finalVelocity, channelGain)) return;
    // Percusión latina (salsa/latin): bongó (martillo) en vez del hi-hat sintético.
    if (typeof maybeTriggerLatinDrum === 'function' && maybeTriggerLatinDrum(safeOpenness > 0.5 ? 'hihatOpen' : 'hihat', time, finalVelocity, channelGain)) return;
    // KIT ACÚSTICO REAL (jazz/rock/funk/...): hi-hat sampleado (abierto/cerrado) en vez de
    // sintetizar → banda, no electrónica. false → seguimos sintetizando.
    if (typeof realDrumsActiveNow === 'function' && realDrumsActiveNow()
        && typeof triggerRealDrumSample === 'function'
        && triggerRealDrumSample(safeOpenness > 0.5 ? 'hihat-open' : 'hihat', finalVelocity, time)) return;
    // MODO MÓVIL HONESTO / móvil real: síntesis NATIVA, no worklet (el worklet corre en el
    // hilo de audio = ax; petardea en géneros densos). Robusto al disfraz de escritorio.
    if (((!IS_MOBILE_DEVICE && window.HONEST_MOBILE_MODE !== true && window.__NGM_REAL_MOBILE !== true) || window.FORCE_DRUM_WORKLET === true) && drumSynthWorkletReady && triggerDrumViaWorklet("hihat", time, finalVelocity, { openness: safeOpenness, kit: window.BaseCompuesta?.kitDeSintesis?.('hihat', state.drumSounds?.hihat) || undefined })) {
      return; // Procesado por worklet (desktop only — en movil sintesis nativa)
    }
    // Render OFFLINE: ni cap del pool ni safety-timer — criterio por contexto
    // (ver el porqué completo en trigger-kick.js).
    const esCtxOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    const contarVozEnPool = !esCtxOffline;
    if (contarVozEnPool) {
      if (activeDrumVoiceCount >= runtimeMaxDrumVoices) return;
      activeDrumVoiceCount++;
    }
  
    // ====== HIHAT MEJORADO: más brillo y textura metálica ======
    // KIT POR GÉNERO + OPENNESS EN LA SÍNTESIS NATIVA (2026-07-31, mismo fantasma que el
    // snare): el preset del kit (pitch/decay/volume) solo lo consumía el worklet, y la
    // síntesis nativa además IGNORABA `openness` — el hi-hat abierto sonaba cerrado en
    // móvil. Ahora: pitch del kit → afinación (clamp ±12 st y techo 16 kHz — a 24 kHz de
    // SR el Nyquist anda en 12k), decay del kit × apertura → cola, volume → velocity.
    const presetHat = (state.drumSounds && state.drumSounds.hihat) || {};
    const kitHat = window.BaseCompuesta?.kitDeSintesis?.('hihat', presetHat) || presetHat;
    const afinacionHat = 2 ** (clamp(Number(kitHat.pitch) || 0, -12, 12) / 12);
    const decayKitHat = Number.isFinite(Number(kitHat.decay)) ? (0.6 + clamp(Number(kitHat.decay), 0, 1) * 0.8) : 1;
    // CERO ES CERO (regla anti-resucitador, ver trigger-clap): kit a 0 = sin pieza.
    // OJO: la voz del pool ya está reservada arriba — devolverla antes de salir.
    if (Number.isFinite(Number(kitHat.volume)) && Number(kitHat.volume) <= 0) {
      if (contarVozEnPool) activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
      return;
    }
    const volumenKitHat = Number.isFinite(Number(kitHat.volume)) ? clamp(Number(kitHat.volume), 0.2, 1.5) : 1;
    const velocidadHat = clamp(finalVelocity * volumenKitHat, 0.08, 1.25);
    // Apertura: el abierto sisea y decae largo (~×6 sobre el cerrado), no es otro timbre.
    const colaHat = decayKitHat * (1 + safeOpenness * 5);
    // EL TECHO MIRA A NYQUIST (2026-09-06): 16 kHz fijos valían a 48 k; en la radio del
    // móvil (24 k, Nyquist 12 k) el realce de presencia a 10 k y los metales a 7,5-8,1 k
    // trabajaban pegados al borde y sus armónicos volvían reflejados. 0,42 × sr = 10 k a 24 k.
    const techoHat = Math.min(16000, ctx.sampleRate * 0.42);
    const frecuenciaHat = (base) => Math.min(techoHat, base * afinacionHat);
    const noiseBuffer = ensureDrumNoiseBuffer(ctx, "hihat");
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    // Osciladores de alta frecuencia para textura metálica
    const metalOsc1 = ctx.createOscillator();
    const metalOsc2 = ctx.createOscillator();
    metalOsc1.type = "square";
    metalOsc2.type = "square";
    // Frecuencias inarmónicas para sonido metálico
    metalOsc1.frequency.setValueAtTime(frecuenciaHat(7523), time);
    metalOsc2.frequency.setValueAtTime(frecuenciaHat(8145), time);

    const metalGain = ctx.createGain();
    const hatDecay = Math.max(0.018, 0.035 * (profile.hatDecayMul || 1)) * colaHat;
    metalGain.gain.value = 0.08 * velocidadHat;
    metalGain.gain.exponentialRampToValueAtTime(0.001, time + hatDecay);

    // Filtros - crear nuevos para evitar inestabilidad por reutilización
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = frecuenciaHat(8000);
    bandpass.Q.value = 0.7;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = frecuenciaHat(5000);
    hp.Q.value = 0.5;

    // Pico de presencia para claridad - reducido para evitar saturación
    const presence = ctx.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = frecuenciaHat(10000);
    presence.gain.value = 1.8;
    presence.Q.value = 0.5;

    const gain = ctx.createGain();
    // Envolvente reducida para evitar saturación
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.32 * velocidadHat, time + 0.001);
    gain.gain.setTargetAtTime(0.001, time + 0.025 * (profile.hatDecayMul || 1) * colaHat, 0.02 * (profile.hatDecayMul || 1) * colaHat);
  
    // Routing
    noise.connect(bandpass);
    bandpass.connect(hp);
    hp.connect(presence);
    metalOsc1.connect(metalGain);
    metalOsc2.connect(metalGain);
    metalGain.connect(presence);
    // COMPENSACIÓN A SAMPLE RATE BAJO (2026-09-06, medido con la sonda de radio por bandas:
    // a 24 kHz la banda del hihat (6-11 k) perdía 4,6 dB y el aire 7 dB respecto a 48 k; el
    // usuario en el móvil: "lo que peor suena es el hihat"). Lo que queda por encima de
    // Nyquist no vuelve, pero lo de 5-11 k sí se puede devolver: shelf de +2,5 dB desde 5 k
    // (medido con el hihat SOLO: 48 k −18,7 dB en 6-11 k; 24 k −21,0; con +4 se pasaba a
    // −17,3 y el pico subía 4 dB; con +2,5 iguala). Knob fino: HAT_COMPENSA_DB.
    // SOLO cuando el contexto va a 24 k o menos.
    if (ctx.sampleRate <= 24000) {
      const compensa = ctx.createBiquadFilter();
      compensa.type = "highshelf";
      compensa.frequency.value = 5000;
      compensa.gain.value = Number.isFinite(Number(window.HAT_COMPENSA_DB)) ? Number(window.HAT_COMPENSA_DB) : 2.5;
      presence.connect(compensa);
      compensa.connect(gain);
    } else {
      presence.connect(gain);
    }
    gain.connect(channelGain);
  
    noise.start(time);
    noise.stop(time + Math.max(0.05, 0.08 * (profile.hatDecayMul || 1) * colaHat));
    metalOsc1.start(time);
    metalOsc1.stop(time + Math.max(0.025, 0.045 * (profile.hatDecayMul || 1) * colaHat));
    metalOsc2.start(time);
    metalOsc2.stop(time + Math.max(0.025, 0.045 * (profile.hatDecayMul || 1) * colaHat));
  
    let released = false;
    let safetyTimerId = 0;
    const releaseVoice = () => {
      if (released) return;
      released = true;
      if (safetyTimerId) { cancelarLiberacionVoz(safetyTimerId); safetyTimerId = 0; }
      if (contarVozEnPool) activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
      try { noise.disconnect(); } catch {}
      try { metalOsc1.disconnect(); } catch {}
      try { metalOsc2.disconnect(); } catch {}
      try { bandpass.disconnect(); } catch {}
      try { hp.disconnect(); } catch {}
      try { presence.disconnect(); } catch {}
      try { metalGain.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
    };
    noise.onended = releaseVoice;
    // El safety cubre el STOP REAL + margen: con la cola de apertura/kit alargada, el
    // 350 ms fijo de antes desconectaría el abierto en pleno siseo (la clase de bug de
    // los safety-timers de pared).
    const colaRealMs = Math.ceil(Math.max(0.05, 0.08 * (profile.hatDecayMul || 1) * colaHat) * 1000);
    if (!esCtxOffline) safetyTimerId = programarLiberacionVoz(releaseVoice, Math.max(0, (time - ctx.currentTime) * 1000) + colaRealMs + 150);
  }

  window.triggerHat = triggerHat;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerHat cargado');
})();
