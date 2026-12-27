/**
 * AUTO-MIGRATED: triggerSnare (Fase 3)
 */
(function() {
  'use strict';

  function triggerSnare(ctx, channelGain, time, velocity = 1, options = {}) {
    // DEDUP anti-doble: el AutoDJ dispara el snare desde varias fuentes que pueden
    // COINCIDIR en el mismo instante (el groove base de state.patterns + capas de
    // ghost/cadencia + el clip del arrangement) → "el snare se duplica y lo tapa
    // todo". Ignorar un segundo golpe del MISMO instante (<48ms); no afecta a
    // redobles reales (van a >100ms a tempos normales). Igual que la darbuka.
    const nowSnareT = Number(time) || 0;
    if (triggerSnare._lastTime !== undefined && Math.abs(nowSnareT - triggerSnare._lastTime) < 0.048) return;
    triggerSnare._lastTime = nowSnareT;
    // Capa metálica del INDUSTRIAL (clang de yunque/chapa sobre el backbeat). No
    // sustituye la caja; suma encima. Solo actúa en industrial/hardtechno/gabber.
    if (typeof maybeLayerIndustrialMetal === 'function') {
      try { maybeLayerIndustrialMetal('snare', time, velocity, channelGain); } catch (e) { window.RedDeFallos?.avisar(e, 'maybeLayerIndustrialMetal'); }
    }
    const profile = getAutoComposerRhythmVoiceProfile();
    const genreKeyForVoice = String(state.autoComposerGenre || '').toLowerCase();
    // KIT POR GÉNERO EN LA SÍNTESIS NATIVA (2026-07-31, el fantasma de móvil "el mismo
    // snare en todos los géneros"): el preset del kit que elige el género/receta (909,
    // industrialsnare, rim, acoustic… con su pitch/decay/volume en DRUM_PRESET_PARAMS)
    // solo lo consumía el WORKLET — y en móvil el worklet está vetado, así que el snare
    // nativo sonaba idéntico en todos los géneros mientras el kick SÍ se acoplaba (él
    // lee sus legacy kickTune/kickBoom, que setDrumPreset sincroniza). Ahora la síntesis
    // nativa lee su drumSounds: pitch en semitonos → afinación, decay 0-1 → escala de la
    // envolvente (0.5 = neutro), volume → velocity.
    const presetSnare = (state.drumSounds && state.drumSounds.snare) || {};
    const cajaDeLaCancion = window.BaseCompuesta?.kitDeSintesis?.('snare', presetSnare) || null;
    const kitSnare = cajaDeLaCancion || presetSnare;
    const afinacionKit = 2 ** (clamp(Number(kitSnare.pitch) || 0, -24, 24) / 12);
    const decayKit = Number.isFinite(Number(kitSnare.decay)) ? (0.6 + clamp(Number(kitSnare.decay), 0, 1) * 0.8) : 1;
    // CERO ES CERO (regla anti-resucitador, ver trigger-clap): kit a 0 = sin pieza.
    if (Number.isFinite(Number(kitSnare.volume)) && Number(kitSnare.volume) <= 0) return;
    const volumenKit = Number.isFinite(Number(kitSnare.volume)) ? clamp(Number(kitSnare.volume), 0.2, 1.5) : 1;
    // TECHO SUAVE (2026-11-05, ver trigger-kick): el backbeat del verso de punk pegaba igual que el del estribillo, los
    // dos cortados a 1,35. Rodilla desde el 80 % del techo: lo fuerte sigue ordenado.
    const cajaPedida = Math.max(0.08, velocity * (profile.snareCrack || 1) * volumenKit);
    const cajaRodilla = 0.8 * 1.35;
    const finalVelocity = cajaPedida <= cajaRodilla ? cajaPedida : cajaRodilla + (1.35 - cajaRodilla) * Math.tanh((cajaPedida - cajaRodilla) / (1.35 - cajaRodilla));
    // Darbuka "Tak" (golpe seco y agudo en el borde de la membrana): el modo
    // rimshot ya sintetiza justo eso —HP alto, decay muy corto, sin cuerpo de
    // caja— mucho más cercano al Tak que el snare con cola de ruido (que suena a
    // caja electrónica). En árabe forzamos ese carácter. Géneros no-árabes intactos.
    // SYNTHWAVE: la caja ochentera ES caja+GATED REVERB (la cola explosiva cortada
    // en seco — su rasgo más icónico y no lo tenía; el módulo vivía acotado a
    // industrial/hardtechno/gabber). Cola algo más larga y contenida que la
    // industrial.
    if ((genreKeyForVoice === 'synthwave')
        && typeof window.playGatedReverb === 'function') {
      try { window.playGatedReverb(time, velocity, channelGain, { gain: 0.19, holdMul: 1.35 }); } catch (e) { window.RedDeFallos?.avisar(e, 'playGatedReverb'); }
    }
    // channelGain al 4º argumento (2026-08-17): estas funciones lo declaran en su
    // firma y NINGUNO de sus ~20 llamadores lo pasaba, así que quedaba `undefined` y
    // la percusión real salía por el bus de batería saltándose la cadena del canal:
    // fader, mute/solo, pan e inserts de kick/snare/hihat no la afectaban. Bajar el
    // fader del hihat no atenuaba el riq; el mute del snare no callaba el bodhrán.
    // FLAMENCO: NO tiene caja — suprimir (palmas + cajón, nunca snare). Caza fills/cadencia/ghost.
    if (typeof maybeTriggerFlamencoDrum === 'function' && maybeTriggerFlamencoDrum('snare', time, finalVelocity)) return;
    // Bodhrán real (celta): "tá" del frame drum en vez de la caja sintética.
    if (typeof maybeTriggerCelticDrum === 'function' && maybeTriggerCelticDrum('snare', time, finalVelocity, channelGain)) return;
    // Darbuka real (árabe): Tak sampleado en vez de síntesis. Si el banco no está
    // cargado aún, devuelve false → seguimos con la síntesis (rimshot, sin silencio).
    if (typeof maybeTriggerArabicDrum === 'function' && maybeTriggerArabicDrum('snare', time, finalVelocity, channelGain)) return;
    // Percusión latina (salsa/latin): quinto/slap de conga en vez de la caja sintética.
    if (typeof maybeTriggerLatinDrum === 'function' && maybeTriggerLatinDrum('snare', time, finalVelocity, channelGain)) return;
    // Notas compartidas (05-10, src/mando/notas-compartidas.js): reparto de pistas o enlace a distancia.
    // DESPUÉS de los filtros (06-10, revisión): delante, el golpe viajaba aunque aquí no fuera a sonar
    // (deduplicado, el kit a 0, y los sustitutos de flamenco, celta, árabe o latino, que suenan
    // aquí: medido en la segunda revisión, delante viajaba una caja o una palma que ese estilo no tiene).
    if (window.NotasCompartidas?.golpe('snare', time, velocity, options)) return;
    // KIT ACÚSTICO REAL (jazz/rock/funk/...): caja sampleada en vez de sintetizar → suena
    // a banda. false → seguimos sintetizando. Gating por género en realDrumsActiveNow().
    // BIG BEAT (fusión, 2026-09-09): la caja de rock lleva DEBAJO la palmada con cola del kit de club
    // en cada golpe — la capa caja+palmada del big beat de los 90.
    if ((typeof window.kitDeBigBeatActivo === 'function')
        && typeof state !== 'undefined' && state && window.kitDeBigBeatActivo(state.autoComposerGenre)
        && typeof triggerRealDrumSample === 'function') {
      try { triggerRealDrumSample('clap', finalVelocity * 0.55, time); } catch (e) { window.RedDeFallos?.avisar(e, 'bigBeat.capaPalmada'); }
    }
    if (typeof realDrumsActiveNow === 'function' && realDrumsActiveNow()
        && typeof triggerRealDrumSample === 'function'
        && triggerRealDrumSample('snare', finalVelocity, time)) return;
    // RAGGA: la "caja" del dancehall digital NO es una caja. Es un RIMSHOT BAJADO DE TONO y
    // capado con un bombo debajo — el "ping pong" de los riddims de los 80, que se conseguía
    // afinando el sidestick de la LinnDrum hacia abajo en la Oberheim DX. Un rimshot corta
    // muchísimo mejor que una caja con bordón destemplada, que es lo que sonaba antes y lo que
    // el usuario oyó como "casi indistinguible".
    const esRiddimDigital = genreKeyForVoice === 'raggamuffin' || genreKeyForVoice === 'dancehall';
    const isRimshot = Boolean(options && options.rimshot) || genreKeyForVoice === 'arabic' || esRiddimDigital;
    // ~4 semitonos abajo: sigue siendo seco y con filo, pero deja de sonar a bloque de madera
    // agudo. El rimshot árabe (el "Tak" de la darbuka) NO se toca: va a su afinación.
    const afinacionRim = esRiddimDigital ? 0.79 : 1;
    // El worklet de percusión IGNORA el flag `rimshot` (solo lee pitch y decay), así que el
    // carácter hay que traducírselo a su vocabulario: tono de rimshot bajado (~+9 semitonos
    // sobre su base de 200 Hz, que es el 420 del rimshot nativo por 0,79) y el decay más
    // corto que admite. La radio no pasa por aquí —renderiza offline y ahí el worklet está
    // desactivado a propósito—, pero el directo de escritorio sí.
    const paramsWorkletCaja = esRiddimDigital
      ? { rimshot: true, pitch: 8.8, decay: 0 }
      : { rimshot: isRimshot, ...(cajaDeLaCancion ? { pitch: cajaDeLaCancion.pitch, decay: cajaDeLaCancion.decay } : null) };
    // MODO MÓVIL HONESTO / móvil real: síntesis NATIVA, no worklet (el worklet corre en el
    // hilo de audio = ax; petardea en géneros densos). Robusto al disfraz de escritorio.
    if (((!IS_MOBILE_DEVICE && window.HONEST_MOBILE_MODE !== true && window.__NGM_REAL_MOBILE !== true) || window.FORCE_DRUM_WORKLET === true) && drumSynthWorkletReady && triggerDrumViaWorklet("snare", time, finalVelocity, paramsWorkletCaja)) {
      return;
    }
    // Render OFFLINE: ni cap del pool ni safety-timer — criterio por contexto
    // (ver el porqué completo en trigger-kick.js).
    const esCtxOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    const contarVozEnPool = !esCtxOffline;
    if (contarVozEnPool) {
      // La caja, como el bombo, con sitio reservado por encima del tope (11-03, plan de fluidez 2.3, ver trigger-kick.js).
      const VOCES_RESERVADAS_A_LA_CAJA = 4;
      if (activeDrumVoiceCount >= runtimeMaxDrumVoices + VOCES_RESERVADAS_A_LA_CAJA) return;
      activeDrumVoiceCount++;
    }

    // ====== SNARE: crack + cuerpo. Rimshot = mas seco, agudo y corto ======
    // La afinación total compone el carácter del rimshot con el pitch del KIT del género.
    const afinacionTotal = afinacionRim * afinacionKit;
    const noiseBuffer = ensureDrumNoiseBuffer(ctx, "snare");
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const noiseHP = ctx.createBiquadFilter();
    noiseHP.type = "highpass";
    noiseHP.frequency.value = (isRimshot ? 3600 : 2200) * afinacionTotal;
    noiseHP.Q.value = isRimshot ? 0.7 : 0.4;

    const noiseLP = ctx.createBiquadFilter();
    noiseLP.type = "lowpass";
    noiseLP.frequency.value = isRimshot ? 11000 : 8500;
    noiseLP.Q.value = 0.5;

    const noisePeak = ctx.createBiquadFilter();
    noisePeak.type = "peaking";
    noisePeak.frequency.value = (isRimshot ? 5500 : 4200) * afinacionTotal * (0.94 + AzarDeAudio.tirar() * 0.12);
    noisePeak.gain.value = (isRimshot ? 2.2 : 1.0) * (profile.snareCrack || 1);
    noisePeak.Q.value = isRimshot ? 0.8 : 0.5;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    if (isRimshot) {
      // Rimshot: ataque mas brusco, decay mucho mas corto (cross-stick/rim hit)
      noiseGain.gain.linearRampToValueAtTime(0.42 * finalVelocity, time + 0.0008);
      noiseGain.gain.setTargetAtTime(0.06 * finalVelocity, time + 0.008, 0.012 * decayKit);
      noiseGain.gain.setTargetAtTime(0.001, time + 0.028 * decayKit, 0.020 * decayKit);
    } else {
      noiseGain.gain.linearRampToValueAtTime(0.32 * finalVelocity, time + 0.001);
      noiseGain.gain.setTargetAtTime(0.14 * finalVelocity, time + 0.015, 0.025 * decayKit);
      noiseGain.gain.setTargetAtTime(0.001, time + 0.055 * decayKit, 0.035 * decayKit);
    }

    const tone1 = ctx.createOscillator();
    tone1.type = "triangle";
    tone1.frequency.setValueAtTime((isRimshot ? 420 : 185) * afinacionTotal, time);
    tone1.frequency.exponentialRampToValueAtTime((isRimshot ? 300 : 140) * afinacionTotal, time + (isRimshot ? 0.025 : 0.05));

    const tone2 = ctx.createOscillator();
    tone2.type = "sine";
    tone2.frequency.setValueAtTime((isRimshot ? 640 : 330) * afinacionTotal, time);
    tone2.frequency.exponentialRampToValueAtTime((isRimshot ? 480 : 220) * afinacionTotal, time + (isRimshot ? 0.018 : 0.03));

    const toneGain = ctx.createGain();
    toneGain.gain.value = 0;
    toneGain.gain.linearRampToValueAtTime((isRimshot ? 0.14 : 0.20) * finalVelocity, time + 0.001);
    toneGain.gain.exponentialRampToValueAtTime(0.001, time + (isRimshot ? 0.035 : 0.065) * decayKit);

    const tone2Gain = ctx.createGain();
    tone2Gain.gain.value = (isRimshot ? 0.12 : 0.08) * finalVelocity;
    tone2Gain.gain.exponentialRampToValueAtTime(0.001, time + (isRimshot ? 0.025 : 0.04) * decayKit);
  
    // EL BOMBO QUE CAPA EL RIMSHOT. En los riddims de los 80 el golpe de "caja" se montaba
    // capando el rimshot con al menos un bombo debajo: eso es lo que le da cuerpo al ping sin
    // devolverlo al terreno de la caja de banda. Va DENTRO de este disparo (no como golpe de
    // kick aparte) para no pelearse con el dedup anti-doble ni con el patrón de bombo.
    let capaGrave = null;
    let capaGraveGain = null;
    if (esRiddimDigital) {
      capaGrave = ctx.createOscillator();
      capaGrave.type = "sine";
      capaGrave.frequency.setValueAtTime(118, time);
      capaGrave.frequency.exponentialRampToValueAtTime(58, time + 0.045);
      capaGraveGain = ctx.createGain();
      capaGraveGain.gain.value = 0;
      capaGraveGain.gain.linearRampToValueAtTime(0.30 * finalVelocity, time + 0.002);
      capaGraveGain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
      capaGrave.connect(capaGraveGain);
      capaGraveGain.connect(channelGain);
      capaGrave.start(time);
      capaGrave.stop(time + 0.09);
    }

    // Routing - con lowpass para reducir ruido agudo
    noise.connect(noiseHP);
    noiseHP.connect(noiseLP);
    noiseLP.connect(noisePeak);
    noisePeak.connect(noiseGain);
    noiseGain.connect(channelGain);
    tone1.connect(toneGain);
    tone2.connect(tone2Gain);
    toneGain.connect(channelGain);
    tone2Gain.connect(channelGain);
  
    noise.start(time);
    noise.stop(time + (isRimshot ? 0.07 : 0.16) * decayKit);
    tone1.start(time);
    tone1.stop(time + (isRimshot ? 0.04 : 0.08) * decayKit);
    tone2.start(time);
    tone2.stop(time + (isRimshot ? 0.03 : 0.05) * decayKit);
  
    let released = false;
    let safetyTimerId = 0;
    const releaseVoice = () => {
      if (released) return;
      released = true;
      if (safetyTimerId) { cancelarLiberacionVoz(safetyTimerId); safetyTimerId = 0; }
      if (contarVozEnPool) activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
      try { noise.disconnect(); } catch {}
      try { tone1.disconnect(); } catch {}
      try { tone2.disconnect(); } catch {}
      try { noiseHP.disconnect(); } catch {}
      try { noiseLP.disconnect(); } catch {}
      try { noisePeak.disconnect(); } catch {}
      try { noiseGain.disconnect(); } catch {}
      try { toneGain.disconnect(); } catch {}
      try { tone2Gain.disconnect(); } catch {}
      if (capaGrave) { try { capaGrave.disconnect(); } catch {} }
      if (capaGraveGain) { try { capaGraveGain.disconnect(); } catch {} }
    };
    noise.onended = releaseVoice;
    if (!esCtxOffline) safetyTimerId = programarLiberacionVoz(releaseVoice, Math.max(0, (time - ctx.currentTime) * 1000) + (isRimshot ? 120 : 240));
  }

  window.triggerSnare = triggerSnare;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerSnare cargado');
})();
