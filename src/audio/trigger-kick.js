/**
 * AUTO-MIGRATED: triggerKick (Fase 3)
 */
(function() {
  'use strict';
  // Un WaveShaper por voz que Chrome suelta al desconectarlo (src/core/audio-pool.js, 02-10).
  const shaperDeVoz = (contexto) => (window._audioPool && window._audioPool.shaperDeVoz ? window._audioPool.shaperDeVoz(contexto) : contexto.createWaveShaper());

  // EL BOMBO DE LAS REFERENCIAS, CORTO Y CON CLIC (2026-10-24). Aislado en directo y medido golpe a golpe contra la batería
  // de 9 goa y 4 techno separada con demucs: el de goa duraba 262 ms hasta −20 dB frente a 151 (78-249), con más nota
  // (0,73 frente a 0,46) y unos 6 dB menos de clic — un «bum» tonal, la razón de que demucs lo contara como bajo. En goa y
  // psy la cola mínima baja de 0,19 a 0,12 s (en triggerKick; el grave lo da el sub al triple del 10-21, que se queda, y el
  // rodante vive en ese hueco) y aquí el clic del batidor se dobla en goa, psy y techno.
  // FUSIÓN, CON EL BOMBO DE LAS REFERENCIAS (2026-10-25). Con sus 36 referencias ya bajadas (referencias/fusion), el directo
  // de dos canciones daba la octava de 31 Hz a −5/−7 dB, 11 dB sobre la mediana (−17): todo su bombo iba por el worklet
  // (114 de 114 golpes), el del sub a la mitad de la cola, y ni siquiera se afinaba a la tónica (fusión no estaba en la
  // lista de electrónicos). Entra en las dos listas: afinado a la ventana de las referencias y por la ruta nativa, como el
  // resto del club. Knob: FUSION_BOMBO_DE_LAS_REFERENCIAS.
  function fusionConBomboDeLasReferencias(genero) {
    return genero === 'fusion' && window.FUSION_BOMBO_DE_LAS_REFERENCIAS !== false;
  }

  function nivelDelClicDelBombo(generoKick, esKickSintetico) {
    if (Number.isFinite(Number(window.KICK_CLICK_LEVEL))) return Math.max(0, Math.min(1.5, Number(window.KICK_CLICK_LEVEL)));
    if (!esKickSintetico) return 0;
    return (/^(goa|psytrance|techno)$/.test(generoKick)) ? 1.0 : 0.5;
  }

  // EL BOOM CON EL QUE SUENA LA COLA (2026-10-29). La cola sale del boom del CARÁCTER del género (effBoom en triggerKick);
  // la afinación se calculaba con state.kickBoom, y con uno afinado y otro sonando la cola caía fuera de la tónica —bombo y
  // bajo rozando una segunda en vez de ser la misma nota—. Medido: dubstep −3,9 semitonos, trap −2,3, acid +2,0, EDM −1,5,
  // psytrance +1,4, minimal +1,2, deephouse −1,0, techno +0,9 (goa ya iba exacto por su ruta propia).
  function boomDeLaColaDelBombo(generoKick) {
    const caracter = (typeof window.getKickCharacter === 'function') ? window.getKickCharacter(generoKick) : null;
    return (caracter && caracter.boom != null) ? caracter.boom : state.kickBoom;
  }

  // Con keyShift: tras un lift el bajo sube y un bombo afinado a la tónica de partida rozaría con él.
  function tonicaDelBombo() {
    return Number(state.autoComposerPhraseRoot) + (Number(state.autoComposerKeyShift) || 0);
  }

  // KICK AFINADO A LA TÓNICA: la cola aterriza en la clase de la tónica dentro de la ventana del género (ver triggerKick).
  function hzDelBomboEnLaTonica(generoKick, clase, medidoContraReferencias) {
    let hz = 440 * Math.pow(2, (24 + clase - 69) / 12);   // octava 1: Do1 = 24 (32,7 Hz)
    // EL GRAVE DE LAS REFERENCIAS (2026-10-22, oido:ficha contra 10 goa, 4 psytrance y 4 acid bajados de YouTube): el
    // bombo de las referencias de goa pega en 59-67 Hz y el de psytrance en 48-55; el nuestro, con la ventana 30-60,
    // caía en 33-46 y la octava de 22-44 Hz se llevaba 14 dB más de energía que en cualquier referencia. Como el máster
    // limita el total, ese sótano aplastaba todo lo demás (125 Hz-8 kHz 8-17 dB por debajo). Knob: GRAVE_DE_LAS_REFERENCIAS.
    const graveDeLasReferencias = medidoContraReferencias && window.GRAVE_DE_LAS_REFERENCIAS !== false;
    const [suelo, techoHz] = !graveDeLasReferencias ? [30, 60] : generoKick === "goa" ? [52, 104] : [46, 92];
    // Una tónica bajo el suelo sube a la QUINTA (nota del acorde: goa 55-78 Hz, el resto 49-69) antes que a la octava
    // (en Mi la ventana de 40 dejaba el bombo de trance en 41 Hz, sótano; a la octava, 82 Hz, sería un tom).
    if (graveDeLasReferencias && hz < suelo) hz *= Math.pow(2, 7 / 12);
    while (hz < suelo) hz *= 2;   // por debajo del suelo no pega: sube una octava
    if (hz >= techoHz) hz /= 2;
    return hz;
  }

  // EL BOMBO DE CLUB QUE SE OYE ES EL QUE SE MIDE (2026-10-24). Grabado el DIRECTO de house (Chrome, 30 s): los 63
  // golpes iban por el worklet, cuyo kick barre a 40 Hz × tune con el sub a la mitad (~20 Hz) y no sabe nada del
  // grave de las referencias (10-22); los renders offline —ficha, snapshots, la ronda ciega— apagan el worklet y
  // oían OTRO bombo, el nativo corregido. Contra 8 referencias el directo daba la octava de 63 Hz 4 dB abajo y la de
  // 125-250 Hz 3-5 dB arriba (centro del grave 110 Hz frente a 65): un tom, no un golpe en el pecho. En los
  // géneros medidos contra referencias va por la ruta nativa, como goa y psy; el industrialkick sigue en el worklet.
  // Knob: BOMBO_DE_CLUB_NATIVO = false.
  // …Y EL DE HARD TECHNO TAMBIÉN (2026-10-24). Iba por el worklet por su carácter industrial (distorsión), y en el directo
  // contra sus referencias la octava de 31 Hz salía a −5 dB (refs −16 a −8: sótano) y la de 63, la del golpe en el pecho,
  // a −10 (refs −3 a −2), con 274 ms de cola. La ruta nativa distorsiona igual (charDrive → waveshaper) y afina la cola a la
  // ventana de las referencias. Industrial, gabber, hardcore y dark siguen en el worklet. Medido (directo A/B): 31 Hz −5,3 → −13
  // y 63 Hz −9,6 → −1,1, dentro de las referencias; lo que queda corto son los medios de la MÚSICA.
  function bomboDeClubVaNativo(medidoContraReferencias, character) {
    const industrialQueSeQueda = character && character.industrial
      && !/^(hardtechno|dark)$/.test(String(state.autoComposerGenre || '').toLowerCase());   // +dark (12-12): si no, en el ordenador seguía sonando el bombo del worklet (cola a 35 Hz) y no el afinado que mide el render
    return medidoContraReferencias && window.BOMBO_DE_CLUB_NATIVO !== false && !industrialQueSeQueda;
  }

  // LA NOTA DEL BOMBO DE GABBER: la tónica (30-60 Hz) subida por octavas hasta que la saturación la hace
  // oír como tono (≥ tonoMinHz). Sin tónica, La1 (55 Hz).
  function notaDelBomboGabber(tono, hzDeLaTonica) {
    let hz = Number.isFinite(hzDeLaTonica) && hzDeLaTonica > 0 ? hzDeLaTonica : 55;
    while (hz < tono.tonoMinHz) hz *= 2;
    return hz;
  }

  // El industrialkick del worklet. Con el kit gabber arranca en el golpe y cae a la NOTA de la tónica, que
  // sostiene (ver TONO_GABBER en kick-character.js); sin él, el golpe seco de siempre.
  function parametrosDelIndustrialkick(character, tuneMul, hzDeLaTonica) {
    const tono = character.tonoGabber;
    if (!tono) return { freq: character.freqHz * tuneMul, decay: character.decaySec, distortion: character.distortion, noise: character.noise };
    return {
      freq: character.freqHz * character.startFreqMul,
      endFreq: notaDelBomboGabber(tono, hzDeLaTonica),
      decay: tono.colaSec,
      caida: tono.caidaSec,
      sostenido: tono.sostenido,
      distortion: character.distortion,
      noise: character.noise,
    };
  }

  // EL BOMBO TIENE SITIO RESERVADO (2026-11-03, plan de fluidez 2.3): con el pool lleno de colas de platos y percusión,
  // el tope se comía el bombo —el pulso— igual que un shaker. Se le dejan estas voces por encima del tope: bajo
  // carga caen antes los adornos que el pulso.
  const VOCES_RESERVADAS_AL_BOMBO = 6;

  function triggerKick(ctx, channelGain, time, velocity = 1) {
    // DEDUP anti-doble: varias fuentes del AutoDJ pueden disparar el kick en el mismo
    // instante → se duplica/satura. Ventana 35ms: caza los golpes coincidentes pero
    // respeta el doble-bombo rápido del metal (semicorcheas a tempos altos van a >70ms).
    const nowKickT = Number(time) || 0;
    if (triggerKick._lastTime !== undefined && Math.abs(nowKickT - triggerKick._lastTime) < 0.035) return;
    triggerKick._lastTime = nowKickT;
    velocity *= 10 ** ((Number(window.getActiveSongRecipe?.()?.bomboDb) || 0) / 20);
    // BREAKDOWN con KICK FUERA: en la fase 'break' de los géneros duros (ver el arco en
    // get-macro-phase-profile), el kick —y su rumble, que cuelga de él— SALEN del todo → solo
    // queda la atmósfera industrial + tensión, y el kick vuelve de GOLPE en el DROP (peak). Es
    // el breakdown clásico de hardtechno. Solo afecta a esos géneros en la fase break (acotada,
    // ~2-3 compases por vuelta).
    if ((String(state.autoComposerMacroPhase || "").toLowerCase() === "break")
        && (/^(hardtechno|industrial|gabber|hardcore|dark)$/.test(String(state.autoComposerGenre || "").toLowerCase())
          || window.PalimpsestoCorpus?.modoDuro?.() === true)   // (11-19) el palimpsesto hard también: su género vivo es «palimpsesto»
        && window.BarajaDeBreaks?.tipoDeBreak?.() !== 'medio-tiempo') {
      return;   // (el break de medio tiempo de la baraja de breaks sí pega: el 1 y el 3)
    }
    // SIDECHAIN SUAVE de ÓRBITA 🛰: el colchón se hunde un pelín con cada kick
    // y vuelve a hincharse — la respiración del dub techno. Nodo DEDICADO
    // (musicDuckGainNode, transparente para el resto) → cero conflicto con el
    // lazo de loudness. Solo modo órbita.
    // ORBITA_SIDECHAIN_DEPTH (def 0.72 = −2.8 dB en el valle).
    const orbitaPump = (typeof window.isIngravidezOrbitaMode === "function") && window.isIngravidezOrbitaMode();
    // PUMPING ELECTRÓNICO generalizado (fase 5 del plan): el mismo bombeo bus-level
    // kick→música para la familia house/trance — el "respirar" clásico que el
    // sidechain por-nota (solo el canal bass) no daba. Más suave que órbita
    // (0.86 ≈ −1.3 dB). No toca psytrance/goa (su rolling bass ES el groove) ni
    // los duros (rumble propio). Knobs: ELECTRONIC_PUMP=false / ELECTRONIC_PUMP_DEPTH.
    // fusion (2026-08-25): banda electro-funk — el pump bus-level es su mitad electrónica
    // (los metales/clavinet respirando con el kick), igual que declara su perfil EDM.
    const PUMP_GENRES = new Set(["house", "deephouse", "techhouse", "trance", "edm", "fusion"]);
    const electronicPump = !orbitaPump && window.ELECTRONIC_PUMP !== false
      && PUMP_GENRES.has(String(state.autoComposerGenre || "").toLowerCase());
    // EL TRANCE RESPIRA ENTERO (2026-09-25). Comparado con seis temas de trance/progresivo de
    // netlabels CC, el bombeo a negra de la mezcla era 12-15 dB frente a 21-38; hundir solo el
    // colchón pista a pista (schedule-note, 197a56dd) no lo movió (A/B en Node: 15,0 → 14,0), porque
    // lead, arp y acordes seguían firmes. En el trance real bombea el bus de música entero: aquí,
    // −6 dB (valle 0,5) en vez del −1,3 de club. Solo trance (su cara "progressive" incluida): la
    // receta 'progressive' también existe en house y en psytrance, y mirar solo su nombre le metía
    // este bombeo a un house progresivo y a un psytrance, que no bombea (su rolling bass ES el
    // groove). ELECTRONIC_PUMP=false lo apaga como al resto del bombeo de club.
    // Knobs: TRANCE_BUS_RESPIRA=false · TRANCE_BUS_VALLE (def 0,5).
    const respiraElBus = (window.ELECTRONIC_PUMP !== false)
      && String(state.autoComposerGenre || "").toLowerCase() === "trance";
    const valleDelTrance = Number.isFinite(Number(window.TRANCE_BUS_VALLE))
      ? Math.max(0.3, Math.min(1, Number(window.TRANCE_BUS_VALLE))) : 0.5;
    // EL MANDO TOMA EL BUS (13-10): con Bombeo o Picado del mando en marcha este bombeo se aparta. Encima
    // del suyo, el del mando caía en los mismos golpes y no se distinguía (house, trance), y en trance la
    // suma de los dos hundidos cruzaba el cero: fase invertida en el golpe, no silencio. Al soltar, vuelve.
    const pedidoDelMando = window.MandoDesvio?.pedidoEnCanal;
    const elMandoTomaElBus = typeof pedidoDelMando === "function" && (pedidoDelMando("bombeo") !== 0 || pedidoDelMando("picado") !== 0);
    if ((orbitaPump || electronicPump || respiraElBus) && !elMandoTomaElBus
        && window.musicDuckGainNode && window.musicDuckGainNode.gain) {
      const g = window.musicDuckGainNode.gain;
      const valle = orbitaPump
        ? (Number.isFinite(Number(window.ORBITA_SIDECHAIN_DEPTH))
          ? Math.max(0.4, Math.min(1, Number(window.ORBITA_SIDECHAIN_DEPTH))) : 0.72)
        : (Number.isFinite(Number(window.ELECTRONIC_PUMP_DEPTH))
          ? Math.max(0.5, Math.min(1, Number(window.ELECTRONIC_PUMP_DEPTH)))
          : (respiraElBus ? valleDelTrance : 0.86));
      const tKick = Math.max(audioCtx.currentTime, Number(time) || audioCtx.currentTime);
      g.cancelScheduledValues(tKick);
      g.setTargetAtTime(valle, tKick, 0.008);          // hundirse CON el golpe (10-28: τ 25→8 ms; con 25 los 30 ms de pegada solo bajaban la mitad)
      g.setTargetAtTime(1, tKick + 0.1, 0.14);          // hincharse de vuelta
    }
    // Notas compartidas (05-10, src/mando/notas-compartidas.js): reparto de pistas o enlace a distancia.
    // DESPUÉS de los filtros (06-10, revisión): delante, el golpe viajaba aunque aquí no fuera a sonar
    // (deduplicado, o el bombo fuera en el break de los duros), y aquí se perdía el bombeo del bus.
    if (window.NotasCompartidas?.golpe('kick', time, velocity)) return;
    const profile = getAutoComposerRhythmVoiceProfile();
    const humanize = state.autoComposerEnabled ? (AzarDeAudio.tirar() * 0.02 - 0.01) : 0;
    // TECHO SUAVE (2026-11-05, punk: la mitad de los bombos llegaban pidiendo 1,3-3,0 y salían TODOS a 1,30 —estribillo
    // igual que verso, ni arco ni último estribillo—). Hasta el 80 % del techo la fuerza pasa tal cual; por encima se
    // dobla con una rodilla (tanh) que se acerca al techo sin tocarlo, así que un golpe más fuerte sigue sonando más fuerte.
    const kickPedido = Math.max(0.08, velocity * (profile.kickPunch || 1) * (1 + humanize));
    const kickRodilla = 0.8 * 1.3;
    const finalVelocity = kickPedido <= kickRodilla ? kickPedido : kickRodilla + (1.3 - kickRodilla) * Math.tanh((kickPedido - kickRodilla) / (1.3 - kickRodilla));
    // RUMBLE (dark/hard techno/industrial): alimenta la cola grave rodante. No-op si el
    // género no tiene rumble (wet cerrado). Va aquí para sonar con el kick sintético/worklet.
    if (typeof triggerKickRumble === "function") triggerKickRumble(time, finalVelocity);
    // channelGain al 4º argumento (2026-08-17): estas funciones lo declaran en su
    // firma y NINGUNO de sus ~20 llamadores lo pasaba, así que quedaba `undefined` y
    // la percusión real salía por el bus de batería saltándose la cadena del canal:
    // fader, mute/solo, pan e inserts de kick/snare/hihat no la afectaban. Bajar el
    // fader del hihat no atenuaba el riq; el mute del snare no callaba el bodhrán.
    // Bodhrán real (celta): frame drum sampleado en vez del kick sintético ("demasiado moderno").
    if (typeof maybeTriggerCelticDrum === 'function' && maybeTriggerCelticDrum('kick', time, finalVelocity, channelGain)) return;
    // El rumble bed DUCKEA con cada kick (solo techno; el módulo se auto-gatea).
    if (typeof window.duckIndustrialRumbleBed === 'function') {
      try { window.duckIndustrialRumbleBed(time); } catch (e) { window.RedDeFallos?.avisar(e, 'duckIndustrialRumbleBed'); }
    }
    // Las texturas del taller de industrial bombean con el bombo (solo suenan en industrial; sin taller, no hace nada).
    if (window.TallerDeIndustrial && typeof window.TallerDeIndustrial.alBombo === 'function') {
      try { window.TallerDeIndustrial.alBombo(time); } catch (e) { window.RedDeFallos?.avisar(e, 'TallerDeIndustrial.alBombo'); }
    }
    // Darbuka real (árabe): reproducir el Dum sampleado en vez de sintetizar. Si el
    // banco aún no está cargado, devuelve false → seguimos con la síntesis (sin silencio).
    if (typeof maybeTriggerArabicDrum === 'function' && maybeTriggerArabicDrum('kick', time, finalVelocity, channelGain)) return;
    // Percusión latina (salsa/latin): tumba de conga en vez del kick sintético.
    if (typeof maybeTriggerLatinDrum === 'function' && maybeTriggerLatinDrum('kick', time, finalVelocity, channelGain)) return;
    // KIT ACÚSTICO REAL (jazz/rock/funk/pop/... no electrónicos): reproducir el sample real
    // en vez de sintetizar → batería de BANDA, no electrónica. Si no aplica/no hay sample,
    // devuelve false → seguimos sintetizando (sin silencio). El gating por género (synth
    // para techno/house/trap) lo hace realDrumsActiveNow().
    if (typeof realDrumsActiveNow === 'function' && realDrumsActiveNow()
        && typeof triggerRealDrumSample === 'function'
        && triggerRealDrumSample('kick', finalVelocity, time)) return;
    // Usar worklet de síntesis en móvil si está disponible
    const tuneMulBase = 2 ** (state.kickTune / 12);
    // KICK AFINADO A LA TONALIDAD (2026-08-22, el kick como diseño). La cola aterrizaba en
    // ~36 Hz fijos (48 × 2^(−5/12)) fuera cual fuera la tónica: en un tema en La (55 Hz) el
    // kick y el bajo rozaban un tritono por debajo del oído. En house/techno/trance/EDM/bass
    // music y en el 808 del trap/hip hop, la cola del kick afinada a la tónica es estándar:
    // el kick ES una nota del acorde, la más grave. Solo electrónica (un kit real no se
    // afina por canción); el ajuste se expresa como factor sobre tuneMul para que valga en
    // las DOS rutas (nativa y worklet, que calculan la cola como 40-48 Hz × tune). Destino:
    // la clase de la tónica en 30-60 Hz (Mi1 41 · La1 55 · Do1 33 · Sol1 49).
    // (KICK_TUNED_TO_KEY: knob retirado el 2026-10-13 (sin tocar en 30+ días; la historia de git guarda la otra rama).)
    let tuneMul = tuneMulBase;
    let hzDeLaTonica = null;   // la cola afinada, para quien la quiera exacta (el bombo psy de goa, abajo)
    // Órbita es virtual: el estado dice «ingravidez» y esta regex, que ya la nombra, no la veía.
    const generoKick = (typeof window.isIngravidezOrbitaMode === 'function' && window.isIngravidezOrbitaMode())
      ? 'orbita' : String(state.autoComposerGenre || '').toLowerCase();
    const esElectronicoParaKick = /^(house|deephouse|techhouse|techno|hardtechno|minimal|acid|trance|psytrance|goa|edm|synthwave|drumandbass|jungle|dubstep|breakbeat|trap|hiphop|drill|reggaeton|afrobeats|industrial|dark|gabber|hardcore|orbita|palimpsesto|raggamuffin)$/.test(generoKick) || fusionConBomboDeLasReferencias(generoKick);
    // Los géneros con referencias bajadas y medidas (oido:ficha, 2026-10-22).
    // + ragga, breakbeat y los urbanos (2026-12-27, el usuario oyendo ragga: «la caja suena un poco sucia»). La caja salía limpia:
    // el bombo llevaba su sub a 22-26 Hz, 18 dB por encima de ella y 12 sobre el resto de la mezcla. No se oye, llena el
    // limitador, y lo que suena encima sale roto. Es la cura del 10-22 en los géneros de bombo sintético que faltaban.
    const medidoContraReferencias = /^(house|deephouse|techhouse|techno|hardtechno|minimal|acid|trance|psytrance|goa|edm|synthwave|drumandbass|jungle|dubstep|dark|raggamuffin|breakbeat|hiphop|trap|drill|reggaeton|afrobeats)$/.test(generoKick) || fusionConBomboDeLasReferencias(generoKick);   // +dark (12-12): techno oscuro de nave, bombo afinado como el de club (golpe −2,6 → +0,6; bombo−bajo 2,8 → 5,4). No es la lista de acento métrico de acabado-fraseo-y-dinamica (check:gemelas): allí están breakbeat y fusión, que aquí llevan otro bombo
    const tonicaKick = tonicaDelBombo();
    if (esElectronicoParaKick && Number.isFinite(tonicaKick)) {
      const clase = ((Math.round(tonicaKick) % 12) + 12) % 12;
      const hz = hzDelBomboEnLaTonica(generoKick, clase, medidoContraReferencias);
      const colaBase = Math.max(28, (48 - Math.max(0, Math.min(1, boomDeLaColaDelBombo(generoKick))) * 16) * tuneMulBase);
      tuneMul = tuneMulBase * (hz / colaBase);
      hzDeLaTonica = hz;
      if (window.__traceVoices) {
        const s = window.__kickTuneStats || (window.__kickTuneStats = { n: 0 });
        s.n += 1; s.tonica = clase; s.hz = Math.round(hz * 10) / 10; s.colaBase = Math.round(colaBase * 10) / 10; s.genero = generoKick;
      }
    }
    const boom = Math.max(0, Math.min(1, state.kickBoom));

    // Carácter de kick por subgénero (industrial/hardtechno/gabber/hardcore/dark).
    // Géneros no agresivos → NEUTRO. Con generoKick, no con el estado: en órbita el estado dice «ingravidez» y su fila no se leía.
    const caracterDelGenero = (typeof window.getKickCharacter === 'function')
      ? window.getKickCharacter(generoKick)
      : null;
    const character = window.CancionPartida ? window.CancionPartida.bomboConCola(caracterDelGenero) : caracterDelGenero;
    // boom efectivo: el carácter TONAL (808/seco) lo sobreescribe. Lo entienden
    // ambas rutas (worklet "kick" y síntesis nativa) → controla peso/cola/grave.
    const effBoom = (character && character.boom != null) ? character.boom : boom;

    // MULTIPLICADORES DE CARÁCTER (1 = neutro → síntesis idéntica a la previa). Se
    // calculan AQUÍ, antes del disparo del worklet, porque las DOS rutas deben
    // aplicarlos: hasta el 2026-09-20 el worklet recibía solo {tune, boom} e IGNORABA
    // el carácter, así que en escritorio el kick del techno salía con 175 ms de cola
    // frente a los 120 ms de la ruta nativa (medido en banco aislado) — a 134 bpm,
    // eso es "sin pegada".
    const charStartFreqMul = character ? character.startFreqMul : 1;
    const charDecayMul = character ? character.decayMul : 1;
    const charSubMul = character ? character.subMul : 1;
    const charClickMul = character ? character.clickMul : 1;
    const charDrive = character ? character.drive : 0;

    // CLICK DEL KICK (2026-08-01, MEDIDO con la sonda float tras cazar el bug del
    // byte-analyser que lo escondía): el kick sintético de los electrónicos apenas
    // GENERA contenido medio — 2-5 kHz a p90 −67 dB en su bus, ~40 dB bajo su propio
    // sub → en cualquier altavoz sin graves profundos "la percusión murmura" por mucho
    // fader o EQ que se ponga (+5 dB de presencia sobre nada sigue siendo nada). Todo
    // kick de techno real lleva su CLICK (el transitorio 2-4 kHz del batidor): es lo
    // que hace que el golpe corte en cualquier transductor. Capa ADITIVA de ~10 ms por
    // golpe, por el MISMO channelGain (mute/fader/sección la gobiernan igual que al
    // cuerpo) y para AMBAS rutas (suena también cuando el cuerpo va por worklet).
    // Knob: window.KICK_CLICK_LEVEL (def 0.5 en electrónicos/urbanos; 0 = fuera).
    {
      const familiaClick = (typeof window.getGenreFamily === "function")
        ? window.getGenreFamily(String(state.autoComposerGenre || "")) : null;
      const esKickSintetico = familiaClick === "electronic" || familiaClick === "urban";
      const nivelClick = nivelDelClicDelBombo(generoKick, esKickSintetico);
      if (nivelClick > 0 && ctx && channelGain) {
        // Ráfaga de RUIDO filtrada (~8 ms), no oscilador barrido: el barrido cruzaba la
        // banda en un suspiro y el click salía a −53 dB (medido) — el ruido pone TODA
        // su energía en banda, como el golpe del batidor real.
        const clickNoise = ctx.createBufferSource();
        clickNoise.buffer = ensureDrumNoiseBuffer(ctx, "hihat");
        const clickHP = ctx.createBiquadFilter();
        clickHP.type = "highpass";
        clickHP.frequency.value = 2100;
        clickHP.Q.value = 0.7;
        const clickGain = ctx.createGain();
        clickGain.gain.setValueAtTime(0.0001, time);
        clickGain.gain.linearRampToValueAtTime(0.7 * nivelClick * finalVelocity, time + 0.001);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.009);
        clickNoise.connect(clickHP);
        clickHP.connect(clickGain);
        clickGain.connect(channelGain);
        clickNoise.start(time);
        clickNoise.stop(time + 0.012);
        clickNoise.onended = () => {
          try { clickNoise.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { clickHP.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { clickGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        };
      }
      // CUERPO AUDIBLE 100-200 Hz (2026-08-01, "el techno parece que no lleva percusión,
      // como siempre" — MEDIDO que la percusión es la capa MÁS ALTA del mix, así que no
      // es nivel: es espectro). La anatomía del kick nativo es un 808: el oscilador
      // ATRAVIESA la zona 100-200 Hz en ~20 ms de barrido y aterriza en 28-48 Hz, más
      // sub-osc a ~25 Hz — todo por debajo de lo que reproduce un altavoz de escritorio
      // sin subwoofer. Un kick de techno real (909) tiene CUERPO ESTABLE en 100-200 Hz:
      // esta capa lo añade (~120 ms de seno que asienta en ~100 Hz), por el MISMO
      // channelGain y para ambas rutas, como el click. En sistemas con graves suma el
      // punch que un 909 tiene de verdad; el sidechain del bajo ya esquiva al kick.
      // Knob: window.KICK_BODY_LEVEL (def 0.45 en electrónicos/urbanos; 0 = fuera).
      const nivelCuerpo = Number.isFinite(Number(window.KICK_BODY_LEVEL))
        ? Math.max(0, Math.min(1.5, Number(window.KICK_BODY_LEVEL)))
        : (esKickSintetico ? 0.45 : 0);
      // En goa esta capa de 100-200 Hz es justo la «cajita» que tapaba al cuerpo de 50 Hz (GOA_BOMBO_CON_GRAVE, abajo).
      const cuerpoFueraEnGoa = (generoKick === "goa" || (generoKick === "psytrance" && window.PSYTRANCE_BOMBO_DE_GOA !== false)) && window.GOA_RODANTE_CON_HUECO !== false && window.GOA_BOMBO_CON_GRAVE !== false;
      if (nivelCuerpo > 0 && !cuerpoFueraEnGoa && ctx && channelGain) {
        const cuerpoOsc = ctx.createOscillator();
        cuerpoOsc.type = "sine";
        cuerpoOsc.frequency.setValueAtTime(155, time);
        cuerpoOsc.frequency.setTargetAtTime(98, time, 0.035);
        const cuerpoGain = ctx.createGain();
        cuerpoGain.gain.setValueAtTime(0.0001, time);
        cuerpoGain.gain.linearRampToValueAtTime(0.5 * nivelCuerpo * finalVelocity, time + 0.003);
        cuerpoGain.gain.setTargetAtTime(0.0001, time + 0.02, 0.03);
        cuerpoOsc.connect(cuerpoGain);
        cuerpoGain.connect(channelGain);
        cuerpoOsc.start(time);
        cuerpoOsc.stop(time + 0.16);
        cuerpoOsc.onended = () => {
          try { cuerpoOsc.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { cuerpoGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        };
      }
    }

    // DEBUG: Desactivado para mejorar rendimiento
    // const now = performance.now();
    // if (!triggerKick._lastDebugLog || (now - triggerKick._lastDebugLog) > 2000) {
    //   console.log(`[Kick Debug] workletReady=${drumSynthWorkletReady}, velocity=${finalVelocity.toFixed(2)}, tune=${tuneMul.toFixed(2)}, boom=${boom.toFixed(2)}, voiceCount=${activeDrumVoiceCount}/${runtimeMaxDrumVoices}`);
    //   triggerKick._lastDebugLog = now;
    // }
  
    // En movil el worklet ha reportado problemas (fire-and-forget sin garantia
    // de success). Desactivamos el worklet y usamos siempre sintesis nativa
    // para garantizar que suene. Desktop lo sigue intentando.
    // MODO MÓVIL HONESTO / móvil real: el worklet sintetiza la batería EN EL HILO DE
    // AUDIO (ax); en géneros densos (techno/jungle/industrial) petardea "a ratos" en los
    // picos de batería. El disfraz de escritorio (IS_MOBILE_DEVICE=false) lo activaba pese
    // a la intención de arriba. Con la ruta NATIVA la síntesis usa nodos C++ optimizados y
    // la creación por golpe cae en el hilo principal (que tiene hueco: lt:0). Robusto al disfraz.
    // EL BOMBO DE GOA PEGA DONDE SE OYE (2026-10-19, con la pista de psy que grabó el usuario). Aislado, el
    // bombo de goa tenía su pico en 27 Hz: el sub va a la mitad de la cola (worklet: 40 Hz → 20; nativo: hasta
    // 22-25), infrasonido que no se oye y que solo come margen al limitador. El de la referencia pega en ~48-50 Hz
    // y deja el resto del pulso al bajo rodante. En goa: ruta nativa (el worklet no deja mover su sub), cola a
    // ≥46 Hz y el sub subido y más discreto, como en los bombos acústicos. Va con el rodante: mismo knob.
    // PSYTRANCE CON EL BOMBO DE GOA (2026-10-22): medido por ventanas, el bombo de psytrance (ruta worklet) salía 11 dB
    // por debajo del de goa en 40-120 Hz y su cuerpo moría a los 120 ms; la mezcla quedaba 4-5 dB bajo la psy
    // grabada en graves. Misma ruta nativa que goa. Knob: PSYTRANCE_BOMBO_DE_GOA = false.
    const bomboDePsy = generoKick === "goa" || (generoKick === "psytrance" && window.PSYTRANCE_BOMBO_DE_GOA !== false);
    const bomboPsyDeGoa = bomboDePsy && window.GOA_RODANTE_CON_HUECO !== false;
    // EL BOMBO DE GOA CON GRAVE (2026-10-21, el usuario tras la tanda «guau guau»: «goa sigue sonando bastante
    // cutre… no suena como el goa»). Aislado con sox: el bombo tenía su energía en 120-400 Hz (−25,8 dB) y
    // bajo 60 Hz nada (−38,4): con la cola de 0,12 s y el barrido de tono con constante 0,036 s, la nota se
    // moría a 100-160 Hz antes de llegar a la tónica, y el sub iba al 45 % (la rebaja de los acústicos).
    // Era un clic con una cajita, no el cuerpo de 45-55 Hz de la psy grabada (banda limpia en 40-60 Hz).
    // Aquí el barrido cae a la tónica en ~30 ms, la cola dura lo que una semicorchea y media (0,19 s) y el
    // sub va entero. Knob: window.GOA_BOMBO_CON_GRAVE = false.
    const bomboConGraveDeGoa = bomboPsyDeGoa && window.GOA_BOMBO_CON_GRAVE !== false;
    if (!bomboPsyDeGoa && !bomboDeClubVaNativo(medidoContraReferencias, character) && (((!IS_MOBILE_DEVICE && window.HONEST_MOBILE_MODE !== true && window.__NGM_REAL_MOBILE !== true) || window.FORCE_DRUM_WORKLET === true) && drumSynthWorkletReady)) {
      // Kick industrial distorsionado (el worklet ya lo sintetiza) para géneros
      // agresivos; kick recto normal para el resto.
      if (character && character.industrial) {
        if (triggerDrumViaWorklet("industrialkick", time, finalVelocity, parametrosDelIndustrialkick(character, tuneMul, hzDeLaTonica))) return;
      } else if (triggerDrumViaWorklet("kick", time, finalVelocity, {
        tune: tuneMul,
        boom: effBoom,
        // CARÁCTER → WORKLET (2026-09-20): el worklet ya lo entiende
        // (drum-synth-processor.js, case "kick"). Se compone igual que en la ruta
        // nativa (decay = … × kickDecayMul × charDecayMul) para que las DOS rutas
        // suenen iguales. Neutro → 1 → idéntico a la síntesis previa.
        decayMul: charDecayMul * (profile.kickDecayMul || 1),
        startFreqMul: charStartFreqMul,
      })) {
        return; // Procesado por worklet
      }
    }
    // Render OFFLINE (radio/export de stems): ni cap del pool (las voces no se liberan
    // en reloj de pared durante un render) ni safety-timer (ver abajo). Criterio por
    // CONTEXTO, no por bandera de sesión: vale para cualquier OfflineAudioContext.
    const esCtxOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    const contarVozEnPool = !esCtxOffline;
    if (contarVozEnPool) {
      if (activeDrumVoiceCount >= runtimeMaxDrumVoices + VOCES_RESERVADAS_AL_BOMBO) return;
      activeDrumVoiceCount++;
    }
  
    // ====== KICK MEJORADO: más punch y cuerpo ======
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const click = ctx.createOscillator(); // Transiente de ataque
    // Crear nuevos gains para evitar inestabilidad por reutilización
    const gain = ctx.createGain();
    const subGain = ctx.createGain();
    const clickGain = ctx.createGain();
  
    // Saturación suave para más calidez
    const saturation = shaperDeVoz(ctx);
    saturation.curve = makeKickSaturationCurve();
    saturation.oversample = "2x";
  
    // El transitorio NO se afina a la tonalidad (tuneMulBase): es pegada, no nota. Solo la cola.
    const startFreq = 160 * tuneMulBase * (0.96 + AzarDeAudio.tirar() * 0.08) * charStartFreqMul; // Más alto para mejor transiente
    // EL BOMBO DE GOA EN LA NOTA DEL RODANTE (2026-10-20). Goa elige ahora tónica en Fa-La para que el bajo ruede
    // en 43-55 Hz (auto-composer-profiles), y el suelo de 46 Hz de arriba pisaba la afinación: en Fa (43,7 Hz) el
    // bombo quedaba un semitono por encima del bajo. Además la cola sale de `effBoom` (el del carácter) y la
    // afinación se calculó con `state.kickBoom`: si difieren, el bombo cae fuera de la nota. En psy bombo y bajo
    // son la MISMA nota turnándose; aquí la cola va exacta a la tónica. Knob: window.GOA_BOMBO_EN_LA_TONICA = false.
    const bomboEnLaTonica = bomboPsyDeGoa && hzDeLaTonica !== null && window.GOA_BOMBO_EN_LA_TONICA !== false;
    const tonoGabber = character && character.tonoGabber;   // kit gabber: la cola es una NOTA sostenida, no un sótano (TONO_GABBER)
    const endFreq = tonoGabber ? notaDelBomboGabber(tonoGabber, hzDeLaTonica)
      : bomboEnLaTonica ? hzDeLaTonica : Math.max(bomboPsyDeGoa ? 46 : 28, (48 - effBoom * 16) * tuneMul);
    const sweep = tonoGabber ? tonoGabber.caidaSec * 2.5
      : bomboConGraveDeGoa ? 0.03 : (0.065 + effBoom * 0.085) * (profile.kickDecayMul < 1 ? 0.92 : 1.02); // Sweep más rápido = más punch
    // Cola mínima de goa 0,19 → 0,12 s: ver nivelDelClicDelBombo (el grave lo da el sub ×3).
    const colaMinimaDeGoa = 0.12;
    const decay = tonoGabber ? tonoGabber.colaSec : Math.max(bomboConGraveDeGoa ? colaMinimaDeGoa : 0.085, (0.12 + effBoom * 0.18) * (profile.kickDecayMul || 1) * charDecayMul);
  
    // Oscilador principal con curva de pitch mejorada
    osc.type = "sine";
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.setTargetAtTime(endFreq, time, sweep * 0.4); // Curva exponencial natural
  
    // Sub-oscilador para graves profundos.
    // …PERO EN LO ACÚSTICO ESE SUB ES INFRASONIDO (2026-09-12, medido con el oído artificial tras "el violín suena
    // mal, sin cuerpo" en celta). El bombo aislado de celta tenía el 57 % de su energía en 18-32 Hz, con picos en
    // 21-27 Hz y cola tan larga que el sub se solapa consigo mismo: correlación con el golpe audible +0,03, o sea un
    // zumbido CONTINUO. En la mezcla, el 86 % de la energía quedaba bajo 150 Hz y solo el 3-4 % por encima de 800
    // (control: world-afro, 48 % en 150-800), y filtrar bajo 30 Hz recuperaba 1,4-2,2 dB de pico que se comía el
    // limitador. A 22 Hz no se oye en ningún altavoz normal: solo aplasta lo que sí se oye, el solista incluido.
    // En un bodhrán, una batería de escobillas o un cajón, el peso del bombo vive en 40-80 Hz.
    // La electrónica y los duros NO se tocan: ahí el sub profundo es el idioma.
    // …Y LA BANDA DE GUITARRAS TAMPOCO LO NECESITA (2026-09-12, barrido del oído sobre 36 géneros): hardrock
    // (−4,4 dB en 18-32 Hz), grunge (−3,7) y funkrock (−4,5) salían con tanto infrasonido como el club, pero su
    // bombo es de batería de banda, no de pista: ahí ese sub de 22 Hz tampoco se oye, solo come margen. Metal y
    // rock, con el mismo kit, salían limpios, así que el margen ya depende del arreglo y no del idioma.
    const GENEROS_ACUSTICOS_DE_BOMBO = /^(celtic|celta|medieval|world|arabic|indian|flamenco|jazz|bossanova|acustico|country|gospel|blues|latin|salsa|classical|orchestral|cinematic|newage|nativeamerican|gypsyswing|balkan|tango|rock|hardrock|grunge|funkrock|punk|metal|ska|reggae|soul|funk|pop|rnb|asiandub|balkanbeats)$/;
    // ASIANDUB (2026-09-12, el peor del barrido: 18-32 Hz a −1,7 dB, medios −13,8, brillo −23,8, pico 0,96). Quitar
    // bordón y atmósfera NO lo cambia (−1,4) y sus picos siguen en 21-26 Hz: es la firma del sub del bombo, la misma
    // que en celta. Y no tiene la excusa del club: es fusión con instrumentos reales encima.
    const subAcusticoDeBombo = GENEROS_ACUSTICOS_DE_BOMBO.test(generoKick) || bomboPsyDeGoa;
    sub.type = "sine";
    // EL SÓTANO DE LA ELECTRÓNICA (2026-10-22, oido:ficha contra 42 referencias): el sub a media cola caía en 22-25 Hz, 5-21 dB
    // sobre cualquier referencia; «el sub profundo es el idioma» (09-12) era suposición. Al unísono. Knob: GRAVE_DE_LAS_REFERENCIAS.
    const subAlUnisono = bomboEnLaTonica || tonoGabber
      || (medidoContraReferencias && window.GRAVE_DE_LAS_REFERENCIAS !== false);
    if (subAlUnisono) {
      // El sub del bombo psy, en la misma nota que la cola (fijo a 45→42 Hz rozaba a Sol-La un tono o más).
      sub.frequency.setValueAtTime(endFreq, time);
    } else {
      sub.frequency.setValueAtTime(Math.max(subAcusticoDeBombo ? 45 : 25, endFreq * 0.5), time);
      sub.frequency.setTargetAtTime(Math.max(subAcusticoDeBombo ? 42 : 22, endFreq * 0.4), time, decay * 0.5);
    }
  
    // Click de ataque para definición (clave para mezclas densas)
    click.type = "square";
    click.frequency.setValueAtTime(3200, time);
    click.frequency.exponentialRampToValueAtTime(800, time + 0.008);
  
    // Envolventes - balance entre volumen y headroom
    const mainLevel = (0.58 + effBoom * 0.12) * finalVelocity;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(mainLevel, time + 0.002); // Attack rápido
    // En goa el cuerpo a la tónica no cede frente al transitorio: el reparto del sub del máster (rama limpia
    // a 0,35 bajo 110 Hz) le quita 9 dB a lo que vive en 45-55 Hz, y medido por ventanas el cuerpo quedaba
    // 15 dB bajo el «tok» de 150 Hz. La psy lo tiene a 3-6 dB. Ver GOA_BOMBO_CON_GRAVE.
    gain.gain.setTargetAtTime(mainLevel * (tonoGabber ? tonoGabber.sostenido : bomboConGraveDeGoa ? 1.0 : 0.68), time + 0.003, 0.015); // Body sustain
    if (tonoGabber) gain.gain.setTargetAtTime(0.001, time + Math.max(0.02, decay - 0.06), 0.02);   // la nota aguanta y se apaga en 60 ms
    else gain.gain.setTargetAtTime(0.001, time + decay * 0.4, decay * 0.35);
  
    // Sub level aumentado para mejor peso en los graves del kick
    // En acústico el sub además pesa MENOS: subido a 42-45 Hz ya se oye de verdad, así que no necesita el nivel
    // que se calibró para no oírse (ver el comentario del oscilador de sub).
    const subLevel = (0.32 + effBoom * 0.28) * finalVelocity * (profile.bassSubMul || 1) * charSubMul
      * (subAcusticoDeBombo && !bomboConGraveDeGoa ? 0.45 : 1) * (bomboConGraveDeGoa ? 3 : 1);
    subGain.gain.setValueAtTime(0, time);
    subGain.gain.linearRampToValueAtTime(subLevel, time + 0.004);
    subGain.gain.setTargetAtTime(0.001, time + decay * 0.5, decay * 0.5);
  
    // Click para definición
    clickGain.gain.setValueAtTime(0.07 * finalVelocity * charClickMul, time);
    clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.012);

    // Drive pre-saturación: empuja más señal al waveshaper tanh (que acota la
    // salida, así que no dispara el volumen) → distorsión del kick. drive 0 → gain
    // 1 → nodo transparente → ruta idéntica a la previa para géneros no agresivos.
    const driveGain = ctx.createGain();
    driveGain.gain.setValueAtTime(1 + charDrive * 4, time);

    // Routing con saturación
    osc.connect(gain);
    sub.connect(subGain);
    click.connect(clickGain);
    gain.connect(driveGain);
    subGain.connect(driveGain);
    clickGain.connect(driveGain);
    driveGain.connect(saturation);
    saturation.connect(channelGain);
  
    osc.start(time);
    sub.start(time);
    click.start(time);
    osc.stop(time + decay + 0.03);
    sub.stop(time + decay * 1.5);
    click.stop(time + 0.015);
  
    let released = false;
    let safetyTimerId = 0;
    const releaseVoice = () => {
      if (released) return;
      released = true;
      if (safetyTimerId) { cancelarLiberacionVoz(safetyTimerId); safetyTimerId = 0; }
      if (contarVozEnPool) activeDrumVoiceCount = Math.max(0, activeDrumVoiceCount - 1);
      try { osc.disconnect(); } catch {}
      try { sub.disconnect(); } catch {}
      try { click.disconnect(); } catch {}
      try { driveGain.disconnect(); } catch {}
      try { saturation.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
      try { subGain.disconnect(); } catch {}
      try { clickGain.disconnect(); } catch {}
    };
    sub.onended = releaseVoice;
    // El safety-timer corre en reloj de PARED. En un render OFFLINE (radio/export) todas
    // las notas del trozo se programan de golpe y el timer desconectaría los nodos ANTES
    // de que el render alcance su instante = "percusión muda tras el primer compás".
    // Offline, onended sí dispara al paso del render y el ctx entero se descarta al
    // acabar → sin timer no hay fuga (la fuga que protege es del ctx VIVO suspendido).
    if (!esCtxOffline) safetyTimerId = programarLiberacionVoz(releaseVoice, Math.max(0, (time - ctx.currentTime) * 1000) + Math.max(300, (decay * 1.6) * 1000 + 100));
  }

  window.triggerKick = triggerKick;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerKick cargado');
})();
