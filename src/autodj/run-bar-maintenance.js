/**
 * AUTO-MIGRATED: runAutoDjBarMaintenance (Fase 3)
 */
(function() {
  'use strict';

  // EL SKANK NO CALLA (2026-08-12, oído: "reggae queda como muy vacío a ratos" + medido
  // en el playhead: guitar_rhythm sin clip los 2 últimos compases de CADA frase de 8 —
  // 25% de la canción sin su motor — y keys cayendo al PatternFallback a negras, "el
  // niño de organillo"). En reggae/ska el contratiempo (skank + bubble) es tan continuo
  // como la batería. En vez de perseguir a cada sembrador que deja el hueco, GARANTÍA en
  // mantenimiento: si el compás que viene no está cubierto, se clona el clip ancla de la
  // pista (mismo mecanismo que el puente glue del macro-rewrite) y el punto único lo
  // puebla con su generador idiomático (SkankPattern / BubbleOrgan).
  function asegurarMotorDeContratiempo(currentBar) {
    const genero = String(window.state?.autoComposerGenre || "").toLowerCase();
    if (!/^(reggae|ska)$/.test(genero)) return;
    if (typeof createArrangementClip !== "function" || typeof commitAutoDjManagedClip !== "function") return;
    const clips = window.arrangementState?.clips;
    if (!Array.isArray(clips)) return;
    for (const pistaMotor of ["guitar_rhythm", "keys"]) {
      const barObjetivo = currentBar + 1;
      const cubierto = clips.some((c) => c && String(c.trackId) === pistaMotor
        && barObjetivo >= (Number(c.startBar) || 0)
        && barObjetivo < (Number(c.startBar) || 0) + Math.max(1, Number(c.durationBars) || 1));
      if (cubierto) continue;
      if (typeof canPlaceAutoDjArrangementClip === "function"
          && !canPlaceAutoDjArrangementClip(pistaMotor, barObjetivo, 2, null)) continue;
      const ancla = (typeof getAutoDjArrangementAnchorClip === "function")
        ? getAutoDjArrangementAnchorClip(pistaMotor, currentBar) : null;
      const patternId = ancla ? Math.max(0, Math.floor(Number(ancla.patternId) || 0))
        : Math.max(0, Math.floor(Number(window.state?.selectedPatternIndex?.[pistaMotor]) || 0));
      try {
        const clipMotor = createArrangementClip(pistaMotor, patternId, barObjetivo, 2);
        clipMotor.instrument = String(window.state?.channels?.[pistaMotor]?.instrument || "") || clipMotor.instrument;
        arrangementInsertClip(clipMotor, { notify: false });
        commitAutoDjManagedClip(clipMotor, Number(window.state?.autoComposerIntensity) || 0.6);
      } catch (_e) { window.RedDeFallos?.avisar(_e, "la garantía nunca rompe el tick"); }
    }
  }

  // LA VENTANA TIENE UN PRINCIPIO, NO SOLO UN MÓDULO (2026-12-25, reloj local de los clips). El sitio dentro de la
  // ventana era `compás % largo del arreglo`, y ese largo CRECE en marcha (la siembra, la evolución y la reescritura
  // macro lo estiran): pasada la primera vuelta, crecer 12 compases movía el cabezal 12 atrás a mitad de canción
  // —medido en techno 2: del 105 al 94 en el groove y del 117 al 105 en el pico— y el tramo ya oído volvía a sonar.
  // Ahora se recuerda en qué compás del transporte empezó la ventana vigente: crecer solo aleja su final.
  function inicioDeLaVentana(compasDelTransporte, largoDelArreglo) {
    let inicio = Math.max(0, Math.round(Number(window.state?.autoComposerWindowStartBar) || 0));
    if (compasDelTransporte < inicio) inicio = 0;   // el transporte volvió a empezar
    if (largoDelArreglo > 1) inicio += Math.floor((compasDelTransporte - inicio) / largoDelArreglo) * largoDelArreglo;
    return inicio;
  }

  // Los primeros compases de la ventana nueva, en TODAS las pistas y antes que nadie. Tres cosas los dejaban a medias
  // (medido en disco, compases 96 y 192: solo bajo e instrument): los clips del final de la ventana anterior seguían
  // «por delante» y la siembra daba esas pistas por cubiertas; el presupuesto de la siembra (40 clips) se lo llevaba
  // la batería de 32 compases; y los que escriben en «el compás que viene» (motor-del-plan) entraban primero en el 1.
  function sembrarElArranqueDeLaVentana(currentBar) {
    if (typeof arrangementState === 'undefined' || !Array.isArray(arrangementState?.clips)) return;
    const vigentes = arrangementState.clips.filter((clip) => !window.esClipReescribiblePorElMotor(clip)
      || (Number(clip.startBar) || 0) <= currentBar + 32);
    // El motor que compone una canción entera para guardarla (motor.js) quiere todos los clips: ahí no se poda.
    if (window.MOTOR_CONSERVAR_CLIPS !== true && vigentes.length < arrangementState.clips.length) {
      arrangementReplaceClips(vigentes, { notify: false });
      notifyArrangementClipMutation({ trackId: null, rebuildSpatialIndex: true });
    }
    ensureAutoDjArrangementSeed({ bars: currentBar + 16, soloLosPrimeros: 4 });
    // La siembra deja huecos adrede en cada pareja de compases y el motor del plan los cubre mirando siempre al compás
    // SIGUIENTE: el primero de la ventana no era el siguiente de nadie, y se quedaba sin las capas que el plan pide.
    window.MotorDelPlan?.garantizar?.(currentBar);
    escribirElBajoQueVaASonar(currentBar, currentBar + 1);
  }

  // El bajo nace de la siembra con un relleno de cuatro notas y es el refresco quien le escribe su línea. Con una ventana
  // nueva nacen todos de golpe y el turno del refresco llegaba tarde: medido en techno, el relleno sonaba en el primer
  // compás (4 notas en vez de 12), y en rock 4 en vez de 9. El que va a sonar no espera turno.
  function escribirElBajoQueVaASonar(desdeCompas, hastaCompas) {
    for (const clip of arrangementState.clips) {
      const primerCompas = Number(clip.startBar) || 0;
      const acaba = primerCompas + Math.max(1, Math.round(Number(clip.durationBars) || 1));
      if (primerCompas >= hastaCompas || acaba <= desdeCompas || Number.isFinite(Number(clip.__genRoot))) continue;
      if (!/(bass|sub|808)/.test(String(clip.trackId || '').toLowerCase())) continue;
      if (window.esClipReescribiblePorElMotor(clip) && !isAudioArrangementClip(clip)) refreshAutoDjManagedClipMidi(clip);
    }
  }

  // LA VUELTA CAE EN FRASE DE OCHO (2026-12-25). El arreglo crece al compás suelto que pide cada uno (110, 111, 116, 122…)
  // y ahí daba la vuelta: con una ventana impar el compás par de los clips caía en el impar de la canción, y todo lo que
  // cuenta de dos, cuatro u ocho en ocho (la figura de bajo de dos compases, el cierre de frase) quedaba corrido desde
  // entonces. Se completa la frase en el ÚLTIMO compás y no al crecer: redondear antes cambiaba el orden en que se
  // componen los clips y movía notas de la primera vuelta (medido: jazz 8 compases, hardtechno 6).
  function completarLaFraseDeLaVentana(currentBar, largoDelArreglo) {
    const COMPASES_DE_FRASE = 8;
    const TOPE_DEL_ARREGLO = 256;
    if (largoDelArreglo <= 1 || currentBar !== largoDelArreglo - 1 || largoDelArreglo % COMPASES_DE_FRASE === 0) return;
    if (window.arrangementState?.loopEnabled) return;
    const largoCompleto = Math.min(TOPE_DEL_ARREGLO, Math.ceil(largoDelArreglo / COMPASES_DE_FRASE) * COMPASES_DE_FRASE);
    window.setArrangementLength?.(largoCompleto);
    ensureAutoDjArrangementSeed({ bars: largoCompleto, soloLosPrimeros: COMPASES_DE_FRASE });
  }

  function runAutoDjBarMaintenance(currentBar) {
    const rawCurrentBar = Math.max(0, Math.floor(Number(currentBar) || 0));
    // Regeneraciones de clips: de fondo, fuera del tick del reloj (regeneracion-de-fondo.js).
    const { regenerar: regenerarClip, hacerLoQueNoPuedeEsperar } = window.RegeneracionDeFondo;
    hacerLoQueNoPuedeEsperar();
    try { asegurarMotorDeContratiempo(rawCurrentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'asegurarMotorDeContratiempo'); }
    const arrangementLenBars = Math.max(0, Math.round(Number(window.arrangementState?.length) || 0));
    const songwriterMode = window.state?.autoComposerSongwriterMode !== false;
    let abreVentana = false;
    // En songwriter el arreglo vive en una ventana acotada. Cuando el reloj absoluto
    // pasa del final, ensureAutoDjArrangementSeed envuelve el playhead, pero esta
    // maintenance seguía podando/curando con el compás absoluto. En géneros largos
    // como balkan a 192 bars, eso dejaba solo el theremin mudo: clips sembrados en
    // 0..128 y mantenimiento buscando/podando en 191. Usar el compás efectivo de
    // ventana mantiene seed, poda y guards hablando del mismo sitio.
    if (window.state) {
      const ventanaAnterior = Number(window.state.autoComposerWindowStartBar) || 0;
      window.state.autoComposerWindowStartBar = inicioDeLaVentana(rawCurrentBar, songwriterMode ? arrangementLenBars : 0);
      abreVentana = window.state.autoComposerWindowStartBar > ventanaAnterior;
      // EL RELOJ MUSICAL TIENE QUE AVANZAR AUNQUE NO HAYA TRANSPORTE (2026-07-30). Esta
      // inicialización era de UNA SOLA VEZ (`if (!Number.isFinite(...))`), y quien lo avanza
      // paso a paso es `runSequencerStep` — que solo corre con el transporte EN VIVO. En la
      // RADIO (render offline, su propio bucle por trozos) y en las sondas headless nadie lo
      // movía: quedaba clavado en el primer compás y, como run-bar y apply-macro-structure
      // leen de aquí, **el arco macro se congelaba en `intro` para toda la sesión** — sin
      // clímax, sin valle, sin dramaturgia. Medido con eval:dramaturgia: los 64 compases
      // reportaban `intro×58` en todos los géneros, y por eso la métrica del clímax nunca
      // encontraba un solo compás de pico (y el "clímax 0" de jazz/medieval no era suyo).
      //
      // Ahora es MONÓTONO y se pone al día: nunca retrocede, y si va por detrás del compás
      // que se está tocando, salta a él. Con transporte vivo el sequencer lo lleva fino y
      // esto no hace nada (ya va igual o por delante); sin transporte, este tick por compás
      // es el que lo mueve.
      const pasoDeEsteCompas = rawCurrentBar * (window.STEPS || 16);
      const relojMusical = Number(window.state.autoComposerTransportAbsoluteStep);
      if (!Number.isFinite(relojMusical) || relojMusical < pasoDeEsteCompas) {
        window.state.autoComposerTransportAbsoluteStep = pasoDeEsteCompas;
      }
    }
    const compasDeLaVentana = Number(window.state?.autoComposerWindowStartBar) || 0;
    if (songwriterMode && compasDeLaVentana > 0) {
      currentBar = rawCurrentBar - compasDeLaVentana;
      // LA VUELTA DEL ARREGLO CONSERVA EL PASO DENTRO DEL COMPÁS (2026-10-20, gemelo de la siembra
      // offline de ensure-arrangement-seed). Esto corre en el paso 15 y runSequencerStep suma 1 justo
      // después: poner el contador en el inicio del compás dejaba los clips MIDI (por contador) en el
      // paso 1 del compás que acaba mientras la batería (por paso de rejilla) tocaba el 0 del siguiente
      // — una semicorchea por delante y un compás por detrás, en directo también, desde la primera
      // vuelta de la ventana. Con el paso conservado, el `+= 1` cae en el 0 del compás siguiente.
      // Knob: window.VUELTA_DEL_ARREGLO_A_TIEMPO = false (como antes).
      // Y EL PASO SALE DEL TRANSPORTE, NO DE state.step (2026-12-25): la radio compone también ENTRE trozos, con state.step
      // parado en el 15 del compás que acabó. Tras la primera vuelta, el primer compás de cada trozo leía los clips quince
      // pasos por delante de su batería (medido en techno: el cabezal pasa de 1279 a 15 en vez de a 0).
      if (window.state) {
        const pasosPorCompas = window.STEPS || 16;
        const pasoDentroDelCompas = window.VUELTA_DEL_ARREGLO_A_TIEMPO !== false
          ? (Math.floor(Number(window.state.autoComposerTransportAbsoluteStep)) || 0) % pasosPorCompas
          : 0;
        window.state.playbackStepCounter = currentBar * pasosPorCompas + pasoDentroDelCompas;
      }
    } else {
      currentBar = rawCurrentBar;
    }
    if (abreVentana) sembrarElArranqueDeLaVentana(currentBar);
    if (songwriterMode) completarLaFraseDeLaVentana(currentBar, arrangementLenBars);
    // LOS GESTOS CUENTAN EN EL RELOJ MUSICAL (12-25). Los que siguen (dron, risers, gates, ecos, cortes, máquinas) apuntan el
    // compás de su último disparo para no repetirse, y currentBar vuelve atrás cada vez que el arreglo da la vuelta o crece:
    // el apunte quedaba en un compás alto y el gesto callaba hasta volver a alcanzarlo (el dron del árabe, para siempre).
    // currentBar sigue siendo el de los clips: siembra, poda, regeneración, motor del plan y barrido de filtro.
    // El compás musical es el que ha llegado: con el inicio de la ventana apuntado, currentBar + inicio = rawCurrentBar.
    const compasMusical = rawCurrentBar;
    const barModulo4 = currentBar % 4;
    const barModulo2 = currentBar % 2;
    // CADENCIA RELATIVA (no paridad absoluta): bajo estrés el caller dispara cada 2
    // compases y antes podía caer SIEMPRE en compases impares → los gates
    // `barModulo2 === 0` (siembra/regen/guard) quedaban muertos = AutoDJ congelado.
    // tickDue = han pasado ≥2 compases desde el último tick de mantenimiento, sea
    // cual sea la paridad con la que nos llamen.
    const lastTickBar = Number(window.__autoDjMaintLastTickBar);
    const tickDue = !Number.isFinite(lastTickBar) || Math.abs(currentBar - lastTickBar) >= 2;
    if (tickDue) {
      window.__autoDjMaintLastTickBar = currentBar;
      window.__autoDjMaintTickCount = (window.__autoDjMaintTickCount || 0) + 1;
    }
    const tick4Due = tickDue && (window.__autoDjMaintTickCount % 2 === 0);

    // Variación BARATA garantizada (ritmo/iqa + maqam) — corre aquí, lo PRIMERO del
    // ciclo, así NO la congela el lock de rendimiento (que solo debe frenar la carga
    // pesada de samples). Evita "vuelve a caer al modo estable sin variaciones".
    if (typeof window.applyArabicVariationTick === "function") {
      try { window.applyArabicVariationTick(compasMusical); } catch (_e) { window.RedDeFallos?.avisar(_e, 'applyArabicVariationTick'); }
    }
    // FX de transición EDM (risers en el build, impacto en el drop) — la "sensación
    // EDM". Barato, solo actúa al CAMBIAR de macro-fase en géneros electrónicos.
    if (typeof window.ensureEdmTransitionFx === "function") {
      try { window.ensureEdmTransitionFx(compasMusical); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureEdmTransitionFx'); }
    }
    // Sonidos de FIRMA por género: crackle de vinilo (lofi/hiphop), sirena de sound-system
    // (jungle/ragga), reverse crash antes del drop, airhorn y zap psicodélico. Los efectos
    // MÁS reconocibles de cada estilo, que no existían en ninguna parte del motor.
    // EL DIRECTOR VA PRIMERO — Y ESTABA EL SEGUNDO (2026-07-30). Decide qué gesto toca en
    // este compás y lo publica en __fxPlan; los módulos de efectos lo consultan después. Pero
    // `ensureGenreSignatureFx` corría ANTES, y como el director solo recalcula el plan cuando
    // cambia el compás, la sirena, el airhorn y el zap arbitraban contra el plan del compás
    // ANTERIOR. Simulado sobre 64 compases: al airhorn se le bloqueaban 3 de sus 4 compases
    // candidatos (deberían ser 2) y al zap 7 de 16 (deberían ser 4), y en los compases 24, 48
    // y 56 se les callaba porque el compás de ANTES tenía un gesto mientras el actual estaba
    // libre — exactamente lo contrario de lo que el arbitraje busca.
    if (typeof window.ensureFxDirector === 'function') {
      try { window.ensureFxDirector(compasMusical); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureFxDirector'); }
    }
    if (typeof window.ensureGenreSignatureFx === "function") {
      try { window.ensureGenreSignatureFx(compasMusical); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureGenreSignatureFx'); }
    }
    // EFECTOS DE PRODUCCIÓN: trance gate, delay throw y noise sweep. Un productor mueve los
    // efectos tanto como las notas, y un efecto que nadie automatiza suena igual que no
    // tenerlo. Se reparten por género y fase, no van todos en todos.
    if (typeof window.ensureProductionFx === "function") {
      try { window.ensureProductionFx(compasMusical); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureProductionFx'); }
    }
    // MOTOR DEL PLAN (2026-09-08): en los planes fieles, las capas que el plan quiere vivas tienen clip siempre.
    // LA PIEZA DEL DROP (2026-09-08): reverse crash + un tiempo de silencio antes del clímax, pump hondo después.
    try { window.FormaPorSecciones?.tickDeRupturas?.(); } catch (_e) { window.RedDeFallos?.avisar(_e, 'tickDeRupturas'); }
    if (window.PiezaDelDrop && typeof window.PiezaDelDrop.tick === 'function') {
      try { window.PiezaDelDrop.tick(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'PiezaDelDrop.tick'); }
    }
    if (window.MotorDelPlan && typeof window.MotorDelPlan.tick === 'function') {
      try { window.MotorDelPlan.tick(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'MotorDelPlan.tick'); }
    }
    // BARRIDO DE FILTRO POR SECCIÓN: el filtro que cierra en el breakdown y abre hacia el
    // drop. Es el gesto más reconocible del club y no existía — había dos implementaciones
    // y las dos estaban muertas (ver section-filter-sweep.js). Va sobre el bus de MÚSICA,
    // así que el kick sigue seco mientras la música se va detrás de la manta.
    if (typeof window.ensureSectionFilterSweep === "function") {
      try { window.ensureSectionFilterSweep(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureSectionFilterSweep'); }
    }
    // AUTOMATIZACIÓN CONTINUA: LFO lentos sobre cutoff/pan/reverb de cada canal. Lo demás
    // se automatiza en escalones de compás y eso se percibe estático; esto hace que todo
    // respire SIEMPRE. Se monta una vez por género y contexto, no cuesta por compás.
    if (typeof window.ensureContinuousAutomation === "function") {
      try { window.ensureContinuousAutomation(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureContinuousAutomation'); }
    }
    // EMOCIÓN AUDIBLE: las 9 emociones movían solo las NOTAS (modos, tempo, dinámica);
    // esto las conecta al brillo, la distancia y la anchura, que es por donde la música
    // real transmite emoción. Se monta una vez por emoción y contexto.
    // Gestos de PLATO (scratch, tape stop, backspin). Va después del director de FX
    // porque el tape stop PARA la música: si coincide con otro gesto, manda este.
    if (typeof window.ensureDjScratch === 'function') {
      try { window.ensureDjScratch(compasMusical); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureDjScratch'); }
    }
    if (typeof window.ensureEmotionSound === 'function') {
      try { window.ensureEmotionSound(); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureEmotionSound'); }
    }
    if (typeof window.ensureDjPalancas === 'function') {
      try { window.ensureDjPalancas(compasMusical); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureDjPalancas'); }
    }
    // Dinámica de sección flamenca (solo de falseta en break, palmas arriba en clímax) —
    // mismo patrón garantizado-por-compás que applyArabicVariationTick.
    if (typeof window.applyFlamencoVariationTick === "function") {
      try { window.applyFlamencoVariationTick(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'applyFlamencoVariationTick'); }
    }
    // Dinámica de sección balcánica (solo del clarinete en break, drop en balkanbeats) —
    // mismo patrón; la fanfarria era un muro constante (auditoría 07-17, Lote 3).
    if (typeof window.applyBalkanVariationTick === "function") {
      try { window.applyBalkanVariationTick(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'applyBalkanVariationTick'); }
    }
    // Medley celta: las tonadas alternas del set suben un tono (el "lift" de sesión).
    if (typeof window.applyCeltaVariationTick === "function") {
      try { window.applyCeltaVariationTick(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'applyCeltaVariationTick'); }
    }
    // Atmósfera industrial (drones de máquina + ruido/estática) — el colchón opresivo.
    if (typeof window.ensureIndustrialTexture === "function") {
      try { window.ensureIndustrialTexture(compasMusical); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensureIndustrialTexture'); }
    }
    // Capa psicoactiva (binaural theta + respiración 0.1 Hz + Shepard infinito +
    // paneo orbital) — ingravidez/newage/ambient.
    if (typeof window.ensurePsychoactiveLayer === "function") {
      try { window.ensurePsychoactiveLayer(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'ensurePsychoactiveLayer'); }
    }
    // Lazo de loudness por MEDIDOR: ajusta el trim de los buses según peak/LUFS/crest
    // reales del master cada compás → la mezcla no vive pegada al limitador (transientes
    // vivos) en vez de confiar solo en niveles estáticos por género.
    if (typeof window.autoDjMeterLoudnessTick === "function") {
      try { window.autoDjMeterLoudnessTick(currentBar); } catch (_e) { window.RedDeFallos?.avisar(_e, 'autoDjMeterLoudnessTick'); }
    }

    const CLEANUP_THRESHOLD = 72;
    // GÉNEROS DE VOZ PESADA (orquestales con samples reales de 3 capas): su techo
    // de clips vivos es MÁS BAJO — classical se congelaba con ~230 (el cap fijo
    // 140 lo mantenía vivo; el cap dinámico por régimen lo superó y RE-CONGELÓ,
    // reproducido 2026-07-11). La palanca coherente es encoger la VENTANA VIVA
    // (poda Y siembra, ver ensure-arrangement-seed): detrás 8 / delante 16 →
    // régimen ≈ 12×tracks ≈ 115 < 140. El resto de géneros mantiene 16/32.
    const generoVentana = String(window.state?.autoComposerGenre || "").toLowerCase();
    const esGeneroPesado = /^(classical|orchestral|cinematic)$/.test(generoVentana);
    const BARS_BEHIND_TO_KEEP = esGeneroPesado ? 8 : 16;
    // Huérfanos POR DELANTE: tras un reinicio de canción (seek hacia atrás del
    // playhead), los clips de la canción anterior quedan delante (startBar >>
    // currentBar) y la poda "hacia atrás" no los toca jamás → acumulación sin tope
    // (medido: 50→138 clips de drums vacíos en una sesión). La siembra normal nunca
    // crea más allá de currentBar+16, así que todo lo que empiece más allá de +32
    // es resto rancio de otro ciclo: fuera.
    const MAX_BARS_AHEAD_TO_KEEP = esGeneroPesado ? 16 : 32;
    // MOTOR_CONSERVAR_CLIPS (2026-09-16, Ravero Composer): la ventana móvil es de DIRECTO —lo que
    // ya sonó no vuelve—. Cuando el motor compone una canción entera para reproducirla o
    // renderizarla después, los clips pasados SON la canción; Motor.componer enciende el knob
    // mientras compone y lo devuelve al salir. Sin él, una canción de 64 compases se quedaba
    // con los últimos 20 y "no sonaba" (cazado en el Chrome del usuario).
    if (window.MOTOR_CONSERVAR_CLIPS !== true && arrangementState.clips.length > CLEANUP_THRESHOLD && (tick4Due || arrangementState.clips.length > CLEANUP_THRESHOLD + 12)) {
      const countBefore = arrangementState.clips.length;
      // PODA CONSCIENTE DEL LAZO: currentBar es el contador GLOBAL siempre creciente,
      // pero con setArrangementLoop activo el playhead LOOPEA dentro de
      // [loopStart, loopEnd) — el mismo desajuste que ya se arregló para la
      // regeneración (ver ANTI-REPETICIÓN más abajo). La ventana temporal
      // [currentBar-16, currentBar+32] dejaba el lazo entero "atrás" en cuanto
      // currentBar superaba loopEnd+16 → esta poda borraba TODOS los clips managed
      // cada 2 compases y la siembra los reponía (medido en vivo: 428→153 y vuelta,
      // ~90 clips re-creados por vuelta de tick, para siempre). Con lazo activo, un
      // clip dentro del lazo volverá a sonar: solo es rancio lo que quede FUERA.
      const loopStartPoda = Number(arrangementState.loopStart) || 0;
      const loopEndPoda = Number(arrangementState.loopEnd) || 0;
      const loopActivoPoda = Boolean(arrangementState.loopEnabled) && (loopEndPoda - loopStartPoda) > 1;
      const nextClips = arrangementState.clips.filter((clip) => {
        if (!window.esClipReescribiblePorElMotor(clip)) return true;
        const clipStart = clip.startBar || 0;
        const clipEnd = clipStart + (clip.durationBars || 1);
        if (loopActivoPoda) {
          return clipEnd > loopStartPoda && clipStart < loopEndPoda;
        }
        // Sin lazo (p. ej. songwriterMode): ventana temporal lineal como siempre.
        const minBarToKeep = Math.max(0, currentBar - BARS_BEHIND_TO_KEEP);
        const maxStartToKeep = currentBar + MAX_BARS_AHEAD_TO_KEEP;
        return clipEnd >= minBarToKeep && clipStart <= maxStartToKeep;
      });
      // TOPE DURO DE SEGURIDAD (2026-07-10, 'el navegador se congela en clásico'):
      // la poda consciente del lazo puede dejar ACUMULAR clips dentro del loop
      // (solapes de starters/bridges sobre la rejilla de siembra → 419 medidos).
      // ARBITRAJE (re-medido en vivo): el tope FIJO de 140 quedaba POR DEBAJO del
      // régimen legítimo de la rejilla de siembra (~tracks × loopLen/2, p.ej.
      // 9×32=288 con lazo de 64) → cap y siembra peleaban para siempre (108
      // reemplazos 418→146→418 en 6 min, localStorage ×4). El tope ahora escala
      // con lo que la siembra VA a reponer (+20% de holgura para starters), con
      // window.CLIPS_HARD_CAP como suelo configurable: solo recorta el EXCESO
      // real (solape acumulado), nunca la rejilla. Y la cercanía se mide contra
      // el playhead LOOPEADO con distancia de anillo — currentBar es el contador
      // global y elegir "lo cercano" a un compás fuera del lazo era arbitrario.
      let clipsFinales = nextClips;
      const capSuelo = Number.isFinite(Number(window.CLIPS_HARD_CAP)) ? Number(window.CLIPS_HARD_CAP) : 140;
      const managedClips = nextClips.filter((c) => c && window.esClipReescribiblePorElMotor(c));
      // Régimen legítimo = lo que las ventanas de retención/siembra mantienen por
      // diseño: el lazo entero con loop activo, o la ventana lineal
      // [−BARS_BEHIND_TO_KEEP, +MAX_BARS_AHEAD_TO_KEEP] en songwriter. Con el
      // suelo fijo (140) por debajo del régimen lineal (~24×tracks≈240) el cap
      // recortaba ~20 clips por tick y la siembra los reponía (re-medido: 66
      // reemplazos/5 min). El cap escala con el régimen y queda como red
      // ANTI-DESBOCADO pura (solape acumulado, fugas), nunca contra la siembra.
      const ventanaVivaBars = loopActivoPoda
        ? (loopEndPoda - loopStartPoda)
        : (BARS_BEHIND_TO_KEEP + MAX_BARS_AHEAD_TO_KEEP);
      const tracksSembrados = new Set(managedClips.map((c) => String(c.trackId || ""))).size;
      const regimenSiembra = Math.ceil(ventanaVivaBars / 2) * Math.max(1, tracksSembrados);
      const clipsHardCap = Math.max(capSuelo, Math.ceil(regimenSiembra * 1.2));
      if (managedClips.length > clipsHardCap) {
        const noManaged = nextClips.filter((c) => !(c && window.esClipReescribiblePorElMotor(c)));
        const loopLenPoda = Math.max(1, loopEndPoda - loopStartPoda);
        const loopedBarPoda = loopActivoPoda
          ? loopStartPoda + (((currentBar - loopStartPoda) % loopLenPoda) + loopLenPoda) % loopLenPoda
          : currentBar;
        const distanciaAnillo = (clip) => {
          const lineal = Math.abs((clip.startBar || 0) - loopedBarPoda);
          return loopActivoPoda ? Math.min(lineal, loopLenPoda - lineal) : lineal;
        };
        const managedCerca = managedClips
          .sort((a, b) => distanciaAnillo(a) - distanciaAnillo(b))
          .slice(0, clipsHardCap);
        clipsFinales = [...noManaged, ...managedCerca];
      }
      if (clipsFinales.length < countBefore) {
        arrangementReplaceClips(clipsFinales, { notify: false });
        notifyArrangementClipMutation({ trackId: null, rebuildSpatialIndex: true });
      }
    }

    // COSECHA de midiClips huérfanos: las podas borran los CLIPS del arrangement pero
    // sus midiClips (con todas las notas) quedaban en el registro global PARA SIEMPRE
    // (medido en vivo: 2681 midiClips para 106 clips referenciados tras 8 min ≈
    // ~320 huérfanos/min — la versión midiClip del clip-index-prune-leak). Criterio
    // SEGURO: solo midiClips con arrangementClipId (nacidos de un clip del arrangement)
    // que ya no referencia NINGÚN clip actual; los clips puros del piano roll del
    // usuario (sin arrangementClipId) y el clip abierto en el editor no se tocan.
    // La cosecha corría SOLO en tick4Due (~cada 4 compases), pero los midiClips se crean
    // mucho más rápido (siembra/regen por compás) → se acumulaban sin tope (medido en vivo
    // 88→316). Igual que la poda de clips de arriba, se dispara TAMBIÉN por CAP: si el
    // registro supera ~160 (muy por encima de los ~110 referenciados), reap en CADA tick
    // hasta bajar. Garantiza crecimiento acotado (la fuga colgaba móvil). Tunable.
    const midiClipRegistrySize = (typeof midiClips === "object" && midiClips) ? Object.keys(midiClips).length : 0;
    const midiClipHarvestCap = Number.isFinite(Number(window.MIDICLIP_HARVEST_CAP)) ? Number(window.MIDICLIP_HARVEST_CAP) : 160;
    if ((tick4Due || midiClipRegistrySize > midiClipHarvestCap) && typeof midiClips === "object" && midiClips) {
      const referencedMidiIds = new Set();
      for (const clip of arrangementState.clips) {
        if (clip && clip.midiClipId) referencedMidiIds.add(String(clip.midiClipId));
      }
      const editorOpenId = window.pianoRollState?.currentClipId || null;
      let reaped = 0;
      for (const midiId of Object.keys(midiClips)) {
        const mc = midiClips[midiId];
        if (!mc || !mc.arrangementClipId) continue;
        if (referencedMidiIds.has(midiId) || midiId === editorOpenId) continue;
        if (typeof removeMidiClip === "function") removeMidiClip(midiId);
        else delete midiClips[midiId];
        reaped += 1;
      }
      if (reaped > 0 && typeof DEBUG_AUTODJ_LOGGING !== "undefined" && DEBUG_AUTODJ_LOGGING) {
        autoDjLog(`Cosechados ${reaped} midiClips huérfanos`);
      }
    }

    const horizonBars = currentBar + 16;
    if (tickDue) {
      ensureAutoDjArrangementSeed({ bars: horizonBars });
    }

    const melodicClipsCount = (tickDue || arrangementState.clips.length < 12)
      ? arrangementState.clips.filter((clip) => clip && window.esClipDelMotor(clip) && isAutoDjMelodicTrackId(clip.trackId)).length
      : 99;
    if (melodicClipsCount < 4) {
      ensureAutoDjMelodicWindowHealth(currentBar, 4);
    }
    if (tickDue || melodicClipsCount < 4) {
      runAutoDjMelodicContinuityGuard();
    }

    // ANTI-REPETICIÓN: la ventana del arrangement está acotada (setArrangementLoop
    // en ensure-arrangement-seed) → el playhead LOOPEA dentro de [loopStart, loopEnd)
    // (los mismos ~32 compases). El generador sí produce frases nuevas, pero antes
    // regenerábamos en `currentBar+2`, y currentBar es el contador GLOBAL siempre
    // creciente (32, 33, 34...), que apunta FUERA del bucle → regenerábamos clips
    // inexistentes y los que SÍ sonaban (0..31) quedaban congelados con su primera
    // frase ("empieza con variaciones y luego se atasca / los clips que se ven no son
    // los que suenan"). FIX: mapear la posición del playhead DENTRO del bucle y
    // regenerar los clips que están a punto de sonar AHÍ, no en el compás global.
    // CARGA: solo cada 2 compases (CPU) — generar melodía cada compás disparaba el
    // lock de estabilidad. El margen de 2-4 compases deja tiempo a que la frase esté lista.
    // PASE EXTRA EN EL COMPÁS DE UNA MODULACIÓN (2026-08-07). El mantenimiento corre
    // cada 2 compases por CPU, y eso abre una carrera que se OYE: si la tónica salta
    // justo DESPUÉS de un tick, el siguiente llega dos compases más tarde — el mismo
    // compás en el que las capas nuevas ya están entrando, y entran en la tónica vieja.
    // Medido en blues: 5 clips (bajo, guitarra rítmica, keys, brass, instrument) con dos
    // compases de margen y aun así rancios; en rock, 0. Una modulación es un evento raro
    // (una cada 20-40 compases), así que un pase extra ahí no mueve la CPU media — y para
    // asegurarlo, este pase SOLO reconcilia tónica: se salta frescura, relleno, bajo y
    // doblados.
    const tonicaVigenteParaPase = ((((Number(state.autoComposerPhraseRoot) || 48)
      + (Number(state.autoComposerKeyShift) || 0)) % 12) + 12) % 12;
    const tonicaAnteriorVista = window.__autoDjUltimaTonicaVista;
    window.__autoDjUltimaTonicaVista = tonicaVigenteParaPase;
    const modulacionRecienVista = Number.isFinite(tonicaAnteriorVista) && tonicaAnteriorVista !== tonicaVigenteParaPase;
    // true = hemos entrado SOLO por la modulación, sin que tocara tick de mantenimiento
    const paseSoloTonica = !tickDue && modulacionRecienVista;
    if ((tickDue || paseSoloTonica)
        && typeof refreshAutoDjManagedClipMidi === "function"
        && arrangementState && Array.isArray(arrangementState.clips)) {
      const loopStart = Number(arrangementState.loopStart) || 0;
      const loopEnd = Number(arrangementState.loopEnd) || 0;
      const loopLen = loopEnd - loopStart;
      const loopActivo = arrangementState.loopEnabled && loopLen > 1;
      // Posición del playhead DENTRO del bucle (lo que REALMENTE suena ahora).
      let loopedBar = loopActivo
        ? loopStart + (((currentBar - loopStart) % loopLen) + loopLen) % loopLen
        : currentBar;
      // SIN BUCLE, EL MAPEO DE ARRIBA NO PROTEGÍA DE NADA (07-26, "las melodías no
      // progresan, se quedan atascadas en una sola frase; solo pasa en modo radio").
      // El arreglo de arriba solo actúa con loopEnabled, y el modo songwriter —que es el
      // DEFAULT— llama a setArrangementLoop con enabled=false. Sin bucle, loopedBar es el
      // contador GLOBAL siempre creciente: en cuanto pasa del último compás sembrado, la
      // regeneración busca clips en posiciones donde no hay ninguno, no encuentra nada y
      // NO REGENERA NADA. Todos los clips se quedan congelados con su primera frase.
      //
      // Por eso se nota "solo en radio": la radio encadena horas sin parar y currentBar se
      // va a miles de compases, muy lejos de la ventana sembrada. En el directo uno para,
      // cambia de género o rerollea, y la resiembra vuelve a poner el playhead dentro.
      //
      // Cura: cuando no hay bucle, plegar igualmente el compás dentro del RANGO REAL de
      // clips del arreglo. Si ya cae dentro, esto no cambia nada.
      if (!loopActivo) {
        let primerCompas = Infinity;
        let ultimoCompas = -Infinity;
        for (const clip of arrangementState.clips) {
          const inicio = Number(clip && clip.startBar);
          if (!Number.isFinite(inicio)) continue;
          if (inicio < primerCompas) primerCompas = inicio;
          const fin = inicio + Math.max(1, Number(clip.durationBars) || 1);
          if (fin > ultimoCompas) ultimoCompas = fin;
        }
        const ventana = ultimoCompas - primerCompas;
        if (Number.isFinite(primerCompas) && ventana > 1 && currentBar >= ultimoCompas) {
          loopedBar = primerCompas + (((currentBar - primerCompas) % ventana) + ventana) % ventana;
        }
      }
      // Compases hasta que `clip` vuelva a sonar (el mismo criterio que el pase de reconciliación).
      // Si ya está sonando, 0: un clip VACÍO que suena es silencio y se rellena en el acto.
      const compasesHasta = (clip) => {
        const inicio = Number(clip.startBar) || 0;
        if (loopedBar >= inicio && loopedBar < inicio + Math.max(1, Math.round(Number(clip.durationBars) || 1))) return 0;
        if (loopActivo) return ((inicio - loopedBar) % loopLen + loopLen) % loopLen;
        return inicio >= loopedBar ? (inicio - loopedBar) : (1000 + inicio);
      };
      // Freno por clip: no regenerar el MISMO clip más de una vez por ~media vuelta
      // del bucle (CPU). Cada clip se refresca aprox. una vez por pasada → en cada
      // vuelta suena distinto sin recargar.
      const frenoBars = Math.max(4, Math.floor((loopActivo ? loopLen : 16) / 2));
      // CAP ANTI-PARONES: tras un cambio de género TODOS los clips quedan elegibles a
      // la vez y este bucle los regeneraba TODOS en el mismo tick (decenas de
      // generaciones n-gram síncronas en el hilo del audio = "muchos parones").
      // Limitamos regens por tick y repartimos con un cursor round-robin (los que no
      // tocan este tick entran en los siguientes; la cobertura total se mantiene,
      // solo se DISTRIBUYE la carga). Ajustable: window.AUTODJ_MAX_REGEN_PER_TICK.
      // Presupuesto reducido SOLO en ULTRALITE (tier 3) o móvil de dev: medido en
      // campo (lt≤5 con ax alto) el hilo principal aguanta el presupuesto completo
      // en móvil real — recortarlo empobrecía la composición sin ganar fluidez.
      // MÓVIL REAL BAJO EL DISFRAZ DEL DEPLOY (2026-09-16): en la web publicada IS_MOBILE_DEVICE es
      // false en un teléfono de verdad (ver audio-context.js: `__NGM_REAL_MOBILE` es la señal
      // estable por UA) → el teléfono recibía el presupuesto de ESCRITORIO: 3 regens + 3 de bajo
      // + 10 rellenos por tick. El panel del usuario en el móvil: "regen 66/rellenos 79 en 22
      // ticks" con cortes reales. El mismo criterio que usan los demás gobernadores de móvil.
      const presupuestoRestringido = window.AUDIO_ENGINE_ULTRALITE === true
        || (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE === true)
        || window.__NGM_REAL_MOBILE === true;
      const maxRegenPorTick = Math.max(1, Number(window.AUTODJ_MAX_REGEN_PER_TICK)
        || (presupuestoRestringido ? 2 : 3));
      let regensEsteTick = 0;
      // TELEMETRÍA DE FRESCURA (07-26, "las melodías se quedan atascadas… sigue pasando"):
      // sin esto no hay forma de distinguir "la regeneración no corre" de "corre y el
      // generador devuelve lo mismo", que piden arreglos opuestos. Se lee en el panel 🧪.
      const frescura = (window.__autoDjFrescura = window.__autoDjFrescura || { regens: 0, fills: 0, ticks: 0, sinCandidato: 0 });
      frescura.ticks += 1;
      frescura.compasActual = currentBar;
      frescura.compasBuscado = loopedBar;
      frescura.plegado = loopedBar !== currentBar;
      // RELLENO INICIAL de clips VACÍOS (sin notas): presupuesto APARTE y mayor. El
      // cap anti-parones de arriba es para RE-generar clips YA poblados; un clip vacío
      // es SILENCIO y DEBE llenarse cuanto antes o la melodía no suena ("solo acordes
      // sueltos, no canciones"). Con 3/tick sobre decenas de clips no se llenaban nunca.
      const maxFillPorTick = Math.max(2, Number(window.AUTODJ_MAX_FILL_PER_TICK)
        || (presupuestoRestringido ? 4 : 10));
      let fillsEsteTick = 0;
      const totalClips = arrangementState.clips.length;
      // FRESCURA DEDICADA DEL BAJO (todos los géneros): el bass compartía el cap round-robin
      // (3/tick) con DECENAS de clips melódicos → en loops largos casi nunca le tocaba turno
      // y quedaba CONGELADO con el primer clip ("el bajo siempre suena igual / solo 4 notas").
      // Aquí tiene presupuesto y freno PROPIOS: se refresca ~una vez por vuelta del loop con
      // una línea nueva (el generador de bajo varía por llamada). No toca el clip que suena.
      // Aplica a TODOS los géneros; en móvil con runtime estable se omite (coste). Opt-out:
      // window.BASS_FRESH_REGEN = false ; cap window.AUTODJ_MAX_BASS_REGEN_PER_TICK (def 3).
      if (!paseSoloTonica && !(AUTO_DJ_STABLE_RUNTIME && IS_MOBILE_DEVICE)) {
        const frenoBass = Math.max(2, Math.floor((loopActivo ? loopLen : 8) / 2)); // ~media vuelta (más movido)
        const maxBassRegen = Math.max(1, Number(window.AUTODJ_MAX_BASS_REGEN_PER_TICK) || 3);
        // POR INMINENCIA Y CON HORIZONTE (2026-08-26) — este carril recorría el array de 0
        // a N, que es EL MISMO fallo que el pase de reconciliación de más abajo ya corrigió
        // y midió con A/B el 08-07: con un cupo pequeño, el ORDEN decide a quién le da
        // tiempo, y el orden del array no tiene nada que ver con qué se va a oír antes.
        //
        // En RADIO se paga doble, y así salió en la telemetría del usuario (2026-08-26):
        // `regen 1764 en 689 ticks` = 2,56 de un tope de 3 por tick, saturado la sesión
        // entera. La radio siembra decenas de compases por delante, así que hay muchos
        // clips de bajo lejanos; el freno los vuelve a hacer elegibles cada 4 compases, de
        // modo que un clip a 40 compases vista se regeneraba una y otra vez ANTES de sonar
        // una sola vez. Cada pasada es una generación de línea de bajo síncrona.
        //
        // Y no era solo CPU desperdiciada: un clip regenerado a 40 compases vista se
        // escribe con la tónica de AHORA, y para cuando suena la canción ya ha modulado —
        // con lo que el pase anti-disonancia tiene que volver a arreglarlo. Trabajo que se
        // crea trabajo. Regenerar cerca de donde va a sonar sale más barato Y más afinado.
        // Knob: AUTODJ_BASS_REGEN_HORIZONTE (compases; 0 = sin horizonte, como antes).
        const horizonteBass = Number.isFinite(Number(window.AUTODJ_BASS_REGEN_HORIZONTE))
          ? Number(window.AUTODJ_BASS_REGEN_HORIZONTE) : 16;
        const candidatosBass = [];
        for (let bi = 0; bi < totalClips; bi += 1) {
          const bclip = arrangementState.clips[bi];
          if (!bclip || !window.esClipReescribiblePorElMotor(bclip) || isAudioArrangementClip(bclip)) continue;
          if (!/(bass|sub|808)/.test(String(bclip.trackId || '').toLowerCase())) continue;
          const bStart = Number(bclip.startBar) || 0;
          const bLen = Math.max(1, Math.round(Number(bclip.durationBars) || 1));
          if (loopedBar >= bStart && loopedBar < bStart + bLen) continue; // no el que suena ahora
          const bmc = bclip.midiClipId && window.midiClips ? window.midiClips[bclip.midiClipId] : null;
          if (!bmc || !Array.isArray(bmc.notes) || bmc.notes.length === 0) continue; // vacíos: ruta de relleno
          const ult = Number(bclip.__lastBassRegenBar);
          if (Number.isFinite(ult) && Math.abs(currentBar - ult) < frenoBass) continue;
          // Misma fórmula que el pase de reconciliación: lo que ya pasó va al final (suena
          // en la vuelta siguiente, hay tiempo de sobra).
          const distancia = bStart >= loopedBar ? (bStart - loopedBar) : (1000 + bStart);
          if (horizonteBass > 0 && distancia > horizonteBass) continue;
          candidatosBass.push({ clip: bclip, distancia });
        }
        candidatosBass.sort((a, b) => a.distancia - b.distancia);
        let bassRegen = 0;
        for (const candidato of candidatosBass) {
          if (bassRegen >= maxBassRegen) break;
          candidato.clip.__lastBassRegenBar = currentBar;
          bassRegen += 1;
          regenerarClip(candidato.clip, candidato.distancia, () => {
            try { refreshAutoDjManagedClipMidi(candidato.clip); frescura.regens += 1; } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
          });
        }
      }
      // PASE PRIORITARIO ANTI-DISONANCIA (07-20 "a veces suena disonante"): reconciliar
      // los clips que se generaron con una TÓNICA distinta a la actual (la tónica salta
      // de golpe en frontera de frase, pero la regen normal va 3/tick round-robin → unas
      // capas quedan en la tónica vieja contra la nueva = 2 raíces a la vez). Estos van
      // ANTES y saltándose el freno (un clip en otra tonalidad es peor que uno repetido);
      // presupuesto propio para no comerse el de frescura ni disparar parones. No toca el
      // clip que suena. Opt-out: window.AUTODJ_ROOT_RECONCILE=false.
      if (window.AUTODJ_ROOT_RECONCILE !== false) {
        const tonicaActualReconcile = (Number(state.autoComposerPhraseRoot) || 48) + (Number(state.autoComposerKeyShift) || 0);
        // TRANSPOSICIÓN INMEDIATA AL MODULAR (2026-09-04, ficha de fusión/breaks-psicodelicos: stab,
        // teclas y lead escritos en Do y bajo y pad en Si♭ EN LOS MISMOS COMPASES, 7,9 % de
        // notas fuera). El golpe de modulación regenera 12-24 clips por tick y salta el que
        // suena: entre el presupuesto y la cola, la canción vive unos compases en dos
        // tonalidades. Regenerar es caro; transponer es gratis: aquí, en el tick en que se
        // ve la modulación, TODOS los clips del motor de esta canción con sello __genRoot
        // en otra tónica se desplazan a la nueva (delta plegado a ±6 st) y se resellan. La
        // regeneración por presupuesto sigue detrás para afinar el contenido; mientras
        // tanto ya no hay bitonalidad. Knob: window.AUTODJ_TRANSPONER_EN_MODULACION = false.
        if (modulacionRecienVista) {
          reconciliarTonicaDeClips(((tonicaActualReconcile % 12) + 12) % 12);
        }
        // GOLPE DE MODULACIÓN (2026-08-15): el cupo normal (6/tick) está pensado para la
        // deriva lenta de tónica, pero una MODULACIÓN deja de golpe la canción entera en
        // dos tonalidades a la vez. Medido en bossanova con la sonda de keyShift por clip:
        // 43 clips en el tono viejo y 35 en el nuevo ENTRELAZADOS en los mismos compases
        // (38-62) — la guitarra y el piano en Re mientras el bajo ya estaba en Mi bemol.
        // Con 6/tick tarda siete compases en ponerse al día, y ese rato SUENA: es el
        // choque más audible que existe (un semitono sostenido entre bajo y comping, 66
        // pasos medidos por el detector). El compás en que cambia el shift se reconcilia
        // a fondo. Knob: window.AUTODJ_RECONCILE_GOLPE_MODULACION = false.
        // Los TRES eventos que desalinean la canción ENTERA de golpe: modular, cambiar de
        // canción (el reroll re-sortea progresión y tónica) y cambiar de género. Los tres
        // van por este mismo carril de 6/tick, que está pensado para la deriva LENTA — el
        // propio comentario de `cancionAjena` acepta "≈ segundos" de retraso, y en una
        // sesión la canción cambia cada dos o tres minutos: los primeros compases de CADA
        // canción nueva arrastran clips de la anterior.
        const shiftAhora = Number(state.autoComposerKeyShift) || 0;
        const cancionAhora = Number(state.autoComposerSongCounter) || 0;
        const generoAhora = String(state.autoComposerGenre || '');
        const cambio = (previo, actual) => Number.isFinite(Number(previo)) || typeof previo === 'string'
          ? previo !== actual : false;
        const huboGolpe = window.AUTODJ_RECONCILE_GOLPE_MODULACION !== false
          && (cambio(state.__ultimoKeyShiftReconciliado, shiftAhora)
            || cambio(state.__ultimaCancionReconciliada, cancionAhora)
            || cambio(state.__ultimoGeneroReconciliado, generoAhora));
        state.__ultimoKeyShiftReconciliado = shiftAhora;
        state.__ultimaCancionReconciliada = cancionAhora;
        state.__ultimoGeneroReconciliado = generoAhora;
        // EL GOLPE DURA DOS COMPASES (2026-08-15, medido con
        // modulacion-reconcile-probe): con 75 clips sellados, 24 en un solo compás deja
        // todavía 44 sin reconciliar en el primer muestreo. Repartirlo en el compás del
        // cambio Y el siguiente cubre ~50 sin doblar el pico de CPU de un compás — que es
        // lo que de verdad puede provocar un dropout. A/B con la sonda: sin golpe, 74 de
        // 74 clips en el tono viejo en el primer muestreo; con golpe, 44.
        if (huboGolpe) state.__golpeReconcileHasta = (Number(currentBar) || 0) + 1;
        const enGolpe = huboGolpe
          || (Number.isFinite(Number(state.__golpeReconcileHasta))
            && (Number(currentBar) || 0) <= Number(state.__golpeReconcileHasta));
        // El golpe respeta el presupuesto restringido (móvil/ahogo): ahí sube a 12, no a
        // 24 — reconciliar de golpe cuesta, y un dropout es peor que un compás desafinado.
        const maxReconcilePorTick = enGolpe
          ? (presupuestoRestringido ? 12 : 24)
          : Math.max(1, Number(window.AUTODJ_MAX_ROOT_RECONCILE_PER_TICK)
            || (presupuestoRestringido ? 3 : 6));
        let reconciliados = 0;
        // POR INMINENCIA, NO POR ÍNDICE DE ARRAY (2026-08-07). El cupo por tick es
        // pequeño a propósito (6, o 3 restringido), así que el ORDEN decide a quién le
        // da tiempo: recorriendo el array de 0 a N se reconciliaban los primeros que
        // aparecían —da igual si suenan dentro de 20 compases— mientras los que entraban
        // en el siguiente se quedaban sin turno — y lo que se cuela SUENA: el bajo
        // entrando en otra tonalidad es la disonancia más audible que hay, y coincide con
        // el oído del usuario ("las melodías suenan disonantes en los géneros de banda").
        // A/B SEMBRADO en rock (misma canción, solo cambia el orden; sonda
        // tonalidad-rezagada-probe --semilla):
        //     semilla 12345: 47 de 48 entradas en la tónica vieja  ->  6 de 48
        //     semilla   777: 43 de 43                              -> 17 de 43
        // Ordenando por cuántos compases faltan para que entren, el mismo cupo cubre
        // primero lo que se va a oír ya. Los clips que acaban de pasar van al final
        // (suenan en la vuelta siguiente: hay tiempo de sobra).
        // (AUTODJ_RECONCILE_POR_INMINENCIA: knob retirado el 2026-10-13.)
        const ordenPorInminencia = [];
        for (let ri = 0; ri < totalClips; ri += 1) {
          const c = arrangementState.clips[ri];
          if (!c || !window.esClipReescribiblePorElMotor(c)) continue;
          const inicio = Number(c.startBar) || 0;
          const distancia = inicio >= loopedBar ? (inicio - loopedBar) : (1000 + inicio);
          ordenPorInminencia.push({ indice: ri, distancia });
        }
        ordenPorInminencia.sort((a, b) => a.distancia - b.distancia);
        // (Probado y descartado 2026-08-09: DESEMPATAR poniendo el lead antes que las voces
        // secundarias, porque estas lo doblan leyendo su clip y si no está escrito componen
        // por su cuenta. No cambia nada — en classical, 37 doblajes con 6 fallos frente a 36
        // con 6. Lo que sí arregló ese fallo fue buscar el clip del lead por SOLAPE de
        // compases en vez de por startBar idéntico, en refresh-managed-clip-midi.)
        // (Probado y descartado 2026-08-07: un "carril de urgencia" que dejaba pasar del
        // cupo a los clips que entran en <=2 compases NO cambiaba nada en A/B sembrado
        // — 6/53 y 17/43 idénticos con cupo 6 y 12. El cupo no es el cuello de botella;
        // lo que importa es el ORDEN. Sin sembrar la semilla habría "confirmado" una
        // mejora inexistente, que es justo la trampa que documenta el proyecto.)
        for (let oi = 0; oi < ordenPorInminencia.length && reconciliados < maxReconcilePorTick; oi += 1) {
          const rclip = arrangementState.clips[ordenPorInminencia[oi].indice];
          if (!rclip || !window.esClipReescribiblePorElMotor(rclip) || isAudioArrangementClip(rclip)) continue;
          const _tidRec = String(rclip.trackId || '').toLowerCase();
          if (!isAutoDjMelodicTrackId(rclip.trackId) && !/(bass|sub|808)/.test(_tidRec)) continue;
          // Solo clips ya generados bajo OTRA tónica (los sin sello aún o los que ya
          // coinciden no entran); si el salto es de octava justa (múltiplo de 12) no
          // hay disonancia de clase, se deja pasar.
          const genRoot = Number(rclip.__genRoot);
          // CLIP SIN SELLO = SOSPECHOSO, NO EXENTO (2026-07-28, "la nueva frase que entra
          // es disonante con la que estaba sonando"). El sello __genRoot lo estampa UN
          // SOLO sitio en todo el proyecto (refresh-managed-clip-midi), así que este pase
          // solo veía los clips que él mismo había tocado antes: los escritos por otra
          // ruta —la siembra inicial, un generador propio de género— nacían sin sello,
          // caían por este `continue` y se quedaban en la tónica vieja indefinidamente.
          // Ahora entran a reconciliarse, lo que además los SELLA: a la segunda pasada ya
          // solo pasan por aquí los que de verdad están desalineados. El cap por tick
          // (6, o 3 con presupuesto restringido) evita el parón del arranque, cuando
          // todavía no hay ninguno sellado.
          const clipSinSello = !Number.isFinite(genRoot);
          // DESAJUSTE DE GÉNERO (2026-08-05): un clip escrito para OTRO género se
          // reconcilia aunque su tónica coincida — era el agujero de la ventana sucia
          // post-rotación (bajo de dubstep en Do "válido" contra rock en Do). Los clips
          // con sello de género ajeno entran como los de tónica desalineada.
          const generoDelClip = String(rclip.__genGenre || '');
          const generoAjeno = Boolean(generoDelClip) && generoDelClip !== String(state.autoComposerGenre || '');
          // …Y CANCIÓN AJENA (2026-08-05): el reroll por canción re-sortea la progresión
          // — un clip de la canción anterior con la misma tónica también es rancio
          // (lofi: bajo viejo en tritono el 50 % de los compases hasta que la frescura
          // llegaba). El sello __genSong lo mete por este carril (cuota 6/tick ≈
          // segundos), en vez de esperar la vuelta del cursor de frescura.
          const cancionDelClip = Number(rclip.__genSong);
          const cancionAjena = Number.isFinite(cancionDelClip)
            && cancionDelClip !== (Number(state.autoComposerSongCounter) || 0);
          // …Y ARMONÍA QUE YA LLEGÓ (2026-09-29): el clip se escribió cuando la banda aún no tenía
          // acorde para su compás (sello __genArmoniaPendiente, ver refresh-managed-clip-midi) y
          // ahora sí lo tiene. Mientras no lo tenga, no entra: no se regenera nada para nada.
          const compositorDeBanda = window.BandComposer || window._autoDjBandComposer;
          const armoniaLlegada = rclip.__genArmoniaPendiente === true && compositorDeBanda
            && typeof compositorDeBanda.getBandChordOffsetForBar === 'function'
            && Number.isFinite(compositorDeBanda.getBandChordOffsetForBar(
              String(state.autoComposerGenre || '').toLowerCase(), Number(rclip.startBar) || 0));
          // …Y ARMONÍA DEL MÁSTER (05-10, mando-companero.js): con otro Ravero máster, el clip escrito antes de saber sus acordes.
          const ensambleDistinto = window.AlineacionExterna?.clipDesalineado(rclip) === true;
          if (!clipSinSello && !generoAjeno && !cancionAjena && !armoniaLlegada && !ensambleDistinto
              && ((genRoot - tonicaActualReconcile) % 12 + 12) % 12 === 0) continue;
          const rStart = Number(rclip.startBar) || 0;
          const rLen = Math.max(1, Math.round(Number(rclip.durationBars) || 1));
          if (loopedBar >= rStart && loopedBar < rStart + rLen) continue; // no el que suena
          const rmc = rclip.midiClipId && window.midiClips ? window.midiClips[rclip.midiClipId] : null;
          if (!rmc || !Array.isArray(rmc.notes) || rmc.notes.length === 0) continue; // vacíos: ruta de relleno
          reconciliados += 1;
          rclip.__lastRegenBar = currentBar;
          regenerarClip(rclip, ordenPorInminencia[oi].distancia, () => {
            try { refreshAutoDjManagedClipMidi(rclip); frescura.fills += 1; } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
          });
        }
      }

      // DOBLADOS CADUCADOS (2026-07-29). La 2ª voz de varios géneros no compone: DOBLA al
      // lead copiando sus notas una tercera arriba. Es una foto del lead en el instante de
      // generarse, así que cuando el lead se regenera —frescura, reconciliador de tónica,
      // cambio de sección— el doblado sigue doblando una melodía que ya no existe. Dos
      // voces que deberían ir en terceras acaban a distancia de 2ª menor, y el clip parece
      // sano: sus notas son válidas, sólo que de otra melodía. Medido en orchestral: 21,2%
      // de 2ª menor entre `instrument` y `lead`, el peor choque del informe.
      //
      // Aquí se compara el sello que dejó el doblado (__dobladoDeVersion) con el
      // modifiedAt actual de su fuente. Si no coinciden, está caducado y se regenera.
      // Presupuesto propio y pequeño —son pocos clips— y nunca el que está sonando.
      if (!paseSoloTonica) {
        const maxDobladosPorTick = Math.max(1, Number(window.AUTODJ_MAX_DOBLADOS_POR_TICK) || 3);
        let dobladosRefrescados = 0;
        for (let di = 0; di < totalClips && dobladosRefrescados < maxDobladosPorTick; di += 1) {
          const dclip = arrangementState.clips[di];
          if (!dclip || !window.esClipReescribiblePorElMotor(dclip) || isAudioArrangementClip(dclip)) continue;
          const dmc = dclip.midiClipId && window.midiClips ? window.midiClips[dclip.midiClipId] : null;
          // Los metales que esperaban a su gancho (metales-que-responden.js) cuentan como doblado caducado en cuanto lo hay.
          const esperaAlGancho = !!(dmc && dmc.__esperaAlGancho && window.MetalesQueResponden && window.MetalesQueResponden.hayGanchoPara(dclip));
          if (!dmc || (!dmc.__dobladoDeClip && !esperaAlGancho)) continue;
          const fuente = window.midiClips ? window.midiClips[dmc.__dobladoDeClip] : null;
          if (!esperaAlGancho && (!fuente || (Number(fuente.modifiedAt) || 0) === (Number(dmc.__dobladoDeVersion) || 0))) continue;
          const dStart = Number(dclip.startBar) || 0;
          const dLen = Math.max(1, Math.round(Number(dclip.durationBars) || 1));
          if (loopedBar >= dStart && loopedBar < dStart + dLen) continue;   // no el que suena
          dobladosRefrescados += 1;
          dclip.__lastRegenBar = currentBar;
          regenerarClip(dclip, compasesHasta(dclip), () => {
            try { refreshAutoDjManagedClipMidi(dclip); frescura.fills += 1; } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
          });
        }
      }

      // STUTTER PRE-DROP JUST-IN-TIME (2026-08-11). El redoble de sinte antes del drop no
      // puede escribirse en generación: el mapa de fases de ESE momento no es el de
      // reproducción (medido: 5 aciertos de 832 clips — "dos relojes", una vez más). Aquí,
      // con el reloj VIVO, se calcula el próximo pre-drop por delante del playhead y se
      // redobla el clip de lead que lo contiene, una sola vez por frontera (sello
      // __stutterEnCompas).
      if (!paseSoloTonica
          && typeof window.__aplicarStutterPreDrop === "function"
          && typeof window.getAutoComposerPhaseAtBar === "function"
          // SOLO ELECTRÓNICOS (2026-08-12, auditoría de seguridad): sin este gate el flag
          // __compasPreDropInminente se armaba también en géneros de BANDA, y la tregua del
          // wrapper les CONGELABA el clip del lead 1-2 compases antes de cada peak — sin
          // redoble a cambio (la función se niega dentro), solo melodía rancia congelada.
          && typeof window.isElectronicGenre === "function"
          && window.isElectronicGenre(state.autoComposerGenre)) {
        // buscar la primera frontera →peak/drop en los próximos 8 compases
        let compasPreDropJit = -1;
        for (let delta = 0; delta < 8; delta += 1) {
          const barAqui = loopedBar + delta;
          const fA = window.getAutoComposerPhaseAtBar(barAqui);
          const fS = window.getAutoComposerPhaseAtBar(barAqui + 1);
          const cA = String((fA && (fA.key || fA)) || "");
          const cS = String((fS && (fS.key || fS)) || "");
          if (/^(peak|drop)$/.test(cS) && !/^(peak|drop)$/.test(cA)) { compasPreDropJit = barAqui; break; }
        }
        window.__compasPreDropInminente = compasPreDropJit > loopedBar ? compasPreDropJit : -1;
        if (compasPreDropJit > loopedBar) {   // > : nunca el compás que ya está sonando
          for (let si = 0; si < totalClips; si += 1) {
            const sclip = arrangementState.clips[si];
            if (!sclip || !window.esClipReescribiblePorElMotor(sclip) || isAudioArrangementClip(sclip)) continue;
            if (!/^(lead|melody)$/.test(String(sclip.trackId || "").toLowerCase())) continue;
            const sStart = Number(sclip.startBar) || 0;
            const sLen = Math.max(1, Math.round(Number(sclip.durationBars) || 1));
            if (compasPreDropJit < sStart || compasPreDropJit >= sStart + sLen) continue;
            try { window.__aplicarStutterPreDrop(sclip, compasPreDropJit); } catch (_e) { window.RedDeFallos?.avisar(_e, '__aplicarStutterPreDrop'); }
            break;
          }
        }
      }

      // RE-ESQUIVE DEL PAD (2026-08-11): el pad esquiva a la melodía al generarse, pero
      // suele escribirse ANTES de que el lead exista → esquivaba contra un mapa vacío
      // (synthwave: lead×pad en MEDIA/ALTA pese al esquive). El pad se sella con la
      // versión de las melodías que vio (__esquiveDeLeadVersion); aquí se compara con la
      // versión ACTUAL de los clips de lead/instrument/keys que lo solapan y, si el lead
      // es más nuevo, se regenera el pad (el esquive corre otra vez, ya con la melodía
      // delante). Mismo mecanismo y mismos límites que el refresco de doblados: pocos
      // clips por tick y nunca el que suena.
      if (!paseSoloTonica) {
        const maxReesquivesPorTick = 2;
        let reesquivados = 0;
        for (let pi = 0; pi < totalClips && reesquivados < maxReesquivesPorTick; pi += 1) {
          const pclip = arrangementState.clips[pi];
          if (!pclip || !window.esClipReescribiblePorElMotor(pclip) || isAudioArrangementClip(pclip)) continue;
          const pmc = pclip.midiClipId && window.midiClips ? window.midiClips[pclip.midiClipId] : null;
          if (!pmc || pmc.__esquivaMelodia !== true) continue;
          const pStart = Number(pclip.startBar) || 0;
          const pLen = Math.max(1, Math.round(Number(pclip.durationBars) || 1));
          if (loopedBar >= pStart && loopedBar < pStart + pLen) continue;   // no el que suena
          // versión más nueva de las melodías que SOLAPAN con este pad
          let versionMelodias = 0;
          // +guitar_lead/winds/brass (2026-08-18): en los géneros de BANDA la voz cantante
          // es guitar_lead, y sin ella en esta lista el re-esquive no se disparaba nunca
          // para rock/metal/hardrock — el acompañamiento se quedaba con el esquive que
          // hizo contra un mapa vacío. Misma lista que VOCES_CANTANTES del generador.
          // …sin la pista del propio colchón (2026-11-21): en metal el pad ES `keys`, y su propio clip, siempre más nuevo que
          // su sello, lo daba por caducado en cada pase (el escritor ya no se lee a sí mismo: electronica-que-sostiene).
          const pistaDelColchon = String(pclip.trackId || '').toLowerCase();
          for (const pistaMel of ['lead', 'instrument', 'keys', 'melody', 'guitar_lead', 'winds', 'brass'].filter((pista) => pista !== pistaDelColchon)) {
            for (const cm of (typeof window.getClipsForTrack === 'function' ? (window.getClipsForTrack(pistaMel) || []) : [])) {
              const cmStart = Number(cm.startBar) || 0;
              const cmLen = Math.max(1, Math.round(Number(cm.durationBars) || 1));
              if (cmStart + cmLen <= pStart || cmStart >= pStart + pLen) continue;   // sin solape
              const cmc = cm.midiClipId && window.midiClips ? window.midiClips[cm.midiClipId] : null;
              const v = Number(cmc && cmc.modifiedAt) || 0;
              if (v > versionMelodias) versionMelodias = v;
            }
          }
          if (!versionMelodias || versionMelodias === (Number(pmc.__esquiveDeLeadVersion) || 0)) continue;
          reesquivados += 1;
          pclip.__lastRegenBar = currentBar;
          regenerarClip(pclip, compasesHasta(pclip), () => {
            try { refreshAutoDjManagedClipMidi(pclip); frescura.fills += 1; } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
          });
        }
      }

      // EL SOLO VUELVE A ESCUCHAR AL RIFF (2026-12-16, metal y hard rock «desentonan entre guitarras»): la rítmica se
      // reescribe después del solo y su medio tono de mitad de compás volvía a morder la nota larga. No se regenera el
      // solo: solo se posan sus notas largas contra el riff nuevo (FuerteEsAcorde.escucharAlRiff). TAMBIÉN el que suena:
      // en power el solo de dos compases se reescribe mientras suena el primero, y el segundo sonaba sin posar (solo se
      // cambian altura y largo de notas; las que ya sonaron dan igual).
      if (!paseSoloTonica && typeof window.FuerteEsAcorde?.riffCambiadoBajo === 'function') {
        for (const clipDelSolo of (typeof window.getClipsForTrack === 'function' ? (window.getClipsForTrack('guitar_lead') || []) : [])) {
          if (!window.FuerteEsAcorde.riffCambiadoBajo(clipDelSolo)) continue;
          try { window.FuerteEsAcorde.escucharAlRiff(clipDelSolo); } catch (_e) { window.RedDeFallos?.avisar(_e, 'FuerteEsAcorde.escucharAlRiff'); }
        }
      }

      const cursorInicio = Math.abs(Math.round(Number(window.__autoDjRegenCursor) || 0)) % Math.max(1, totalClips);
      for (let paso = 0; paso < totalClips && !paseSoloTonica; paso += 1) {
        const i = (cursorInicio + paso) % totalClips;
        // solo cortar el barrido cuando AMBOS presupuestos (re-gen y relleno) están agotados
        if (regensEsteTick >= maxRegenPorTick && fillsEsteTick >= maxFillPorTick) break;
        const clip = arrangementState.clips[i];
        if (!clip || !window.esClipReescribiblePorElMotor(clip) || isAudioArrangementClip(clip)) continue;
        // Incluir el BAJO además de las pistas melódicas: isAutoDjMelodicTrackId
        // excluye bass/sub/808, así que el bajo NO entraba en la regen por frescura
        // y, como el barrido unificado solo rellena clips VACÍOS, una vez escrito
        // quedaba CONGELADO con el primer riff y no seguía los cambios de progresión/
        // sección → bajo monótono. Su rama de escritura en refresh (buildRiffNotes)
        // es segura de regenerar.
        // TREGUA DEL REDOBLE (2026-08-11): la frescura reescribía el clip del lead justo
        // cuando el JIT acababa de ponerle el redoble pre-drop (escrito 10 veces, sonando
        // 0: la carrera la ganaba siempre la regen). Mientras el pre-drop inminente caiga
        // dentro de este clip, la regen lo deja en paz — un tick después del drop vuelve
        // a estar disponible.
        {
          const preDropInm = Number(window.__compasPreDropInminente);
          if (Number.isFinite(preDropInm) && preDropInm >= 0
              && /^(lead|melody)$/.test(String(clip.trackId || '').toLowerCase())) {
            const cStart = Number(clip.startBar) || 0;
            const cLen = Math.max(1, Math.round(Number(clip.durationBars) || 1));
            if (preDropInm >= cStart && preDropInm < cStart + cLen) continue;
          }
        }
        const _tidRegen = String(clip.trackId || '').toLowerCase();
        const esPistaBajo = /(bass|sub|808)/.test(_tidRegen);
        // "perc" (Metal Perc industrial) tiene escritor propio — incluirlo en la regen.
        const esPistaPerc = _tidRegen === 'perc';
        if (!isAutoDjMelodicTrackId(clip.trackId) && !esPistaBajo && !esPistaPerc) continue;
        // FAST-PATH RELLENO: si el clip está VACÍO (sin midiClip o sin notas), llenarlo
        // YA — sin esperar a "empieza pronto", sin freno, sin cap de re-gen (presupuesto
        // propio). Un clip vacío no suena; debe poblarse o no hay melodía.
        const _mcFill = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
        // PLACEHOLDER = VACÍO: los clips nacen con notas de relleno SIN traza de
        // composición y TODAS al mismo pitch (bajo: 6 notas de C2 clavado) — no son
        // música, son sitio reservado. Antes contaban como "poblados" y esquivaban
        // el presupuesto de relleno urgente → iban por el carril lento (3 regens/
        // tick con freno) que nunca limpiaba el backlog mientras la siembra creaba
        // placeholders nuevos por delante ("el bajo suena una sola nota, 3 días";
        // verificado en vivo: refresh manual sobre un clip '?' escribe perfecto —
        // el escritor estaba sano, el planificador no le llegaba). Detección por
        // CONTENIDO, no por cuenta de notas (el detector ≤1 nota se quedaba corto).
        const _esPlaceholder = _mcFill && Array.isArray(_mcFill.notes) && _mcFill.notes.length > 0
          && !_mcFill.__compositionTrace
          && new Set(_mcFill.notes.map((n) => n && n.pitch)).size <= 1;
        const _clipVacio = !_mcFill || !Array.isArray(_mcFill.notes) || _mcFill.notes.length === 0
          || _esPlaceholder;
        // UN CLIP VACÍO A PROPÓSITO NO ES UN CLIP QUE RELLENAR (2026-08-08). En los
        // géneros que delegan el grave al sintético (acid, minimal…), la pista `bass`
        // se vacía adrede: el guardián BassSynthExclusivo lo hace en cada regeneración.
        // Pero este relleno la veía "vacía = silencio, hay que curarla" y la repoblaba,
        // así que los dos se peleaban y el bajo intruso reaparecía. Medido tras limpiar
        // el bajo viejo en el cambio de género: 0 notas y a los 10 s otra vez 20.
        // Es la misma familia que los clamps que resucitan silencios intencionales.
        // …pero OJO: solo si está vacío DE VERDAD. Si lo que hay es un PLACEHOLDER (notas
        // sin firma de generador, todas en la misma altura — el clásico C2 clavado), hay
        // que dejar que pase: al regenerarlo, el guardián BassSynthExclusivo lo vacía. Al
        // primer intento bloqueé también ese caso y el placeholder se quedaba a vivir,
        // que es peor que el problema (medido: 20 notas en do grave conviviendo con el 303).
        const _bajoDelegadoVacio = String(clip.trackId || "") === "bass"
          && !_esPlaceholder
          && typeof window.elGraveLoLlevaElSintetico === "function"
          && window.elGraveLoLlevaElSintetico("bass");
        if (_clipVacio && !_bajoDelegadoVacio) {
          if (fillsEsteTick < maxFillPorTick) {
            fillsEsteTick += 1;
            clip.__lastRegenBar = currentBar;
            window.__autoDjRegenCursor = i + 1;
            // Sembrar un patrón poblado ANTES del refresh (igual que hace el guard de
            // continuidad): si todas las ramas generativas declinan y el patrón del
            // clip está vacío, el refresh "tiene éxito" con 0 notas y el clip
            // incurable consume presupuesto de fill en CADA tick (en móvil, 4/tick,
            // aplazando rellenos reales tras un cambio de género).
            regenerarClip(clip, compasesHasta(clip), () => {
              if (!esPistaBajo && !esPistaPerc && typeof ensureAutoDjMelodicSeedPattern === "function") {
                try {
                  const _basePat = Math.max(0, Math.floor(Number(state.selectedPatternIndex?.[clip.trackId]) || 0));
                  ensureAutoDjMelodicSeedPattern(clip.trackId, _basePat, Number(state.autoComposerIntensity) || 0.58);
                } catch (_e) { window.RedDeFallos?.avisar(_e, "tolerar"); }
              }
              try { refreshAutoDjManagedClipMidi(clip); } catch (_e) { window.RedDeFallos?.avisar(_e, 'refreshAutoDjManagedClipMidi'); }
            }, { aunqueSuene: true });
          }
          continue;
        }
        const clipStart = Number(clip.startBar) || 0;
        const clipLen = Math.max(1, Math.round(Number(clip.durationBars) || 1));
        // ¿El playhead está DENTRO del clip ahora mismo? Si sí, NO lo regeneramos
        // (cambiar sus notas mientras suena = glitch). Se refrescará en cuanto el
        // playhead salga de él.
        const playheadDentro = loopedBar >= clipStart && loopedBar < clipStart + clipLen;
        if (playheadDentro) continue;
        // ¿Empieza pronto (clip corto) o es un clip LARGO (>=2 compases)? Los largos
        // se regeneran SIEMPRE que no estén sonando → cada vuelta del bucle traen una
        // línea nueva en vez de repetir la misma frase larga ("clips largos repetidos").
        const margen = ((clipStart - loopedBar) % (loopActivo ? loopLen : 99999) + (loopActivo ? loopLen : 99999)) % (loopActivo ? loopLen : 99999);
        const empiezaPronto = margen >= 1 && margen <= 6;
        const esClipLargo = clipLen >= 2;
        if (!empiezaPronto && !esClipLargo) continue;
        // Freno: si se regeneró hace poco, esperar.
        const ultimaRegen = Number(clip.__lastRegenBar);
        if (Number.isFinite(ultimaRegen) && Math.abs(currentBar - ultimaRegen) < frenoBars) continue;
        // cap de RE-generación de clips ya poblados (anti-parones); los vacíos ya
        // se llenaron arriba con su presupuesto propio.
        if (regensEsteTick >= maxRegenPorTick) continue;
        clip.__lastRegenBar = currentBar;
        regensEsteTick += 1;
        // Avanzar el cursor más allá de este clip: el próximo tick continúa desde aquí.
        window.__autoDjRegenCursor = i + 1;
        regenerarClip(clip, margen, () => {
          try { refreshAutoDjManagedClipMidi(clip); } catch (_e) { window.RedDeFallos?.avisar(_e, 'refreshAutoDjManagedClipMidi'); }
        });
      }
    }

    escribirElBajoQueVaASonar(currentBar + 1, currentBar + 3);   // dos: bajo estrés el mantenimiento corre uno de cada dos

    return {
      barModulo2,
      barModulo4,
      melodicClipsCount,
      horizonBars,
    };
  }


  /**
   * RECONCILIAR LA TÓNICA DE LOS CLIPS YA ESCRITOS — transponerlos a la tónica nueva.
   * Extraída del pase de mantenimiento (2026-09-15) para poder llamarla desde DOS sitios,
   * que es lo que arregla el compás bitonal que quedaba:
   *   · aquí, cuando el mantenimiento VE una modulación (el camino de siempre);
   *   · y desde run-bar.js, en el instante en que el plan tonal aplica la casa nueva.
   * Hacía falta lo segundo porque el orden dentro del compás juega en contra: el
   * mantenimiento corre en la línea 100 de runAutoComposerBar y la casa tonal se fija en la
   * 2480, así que en el compás de la modulación este pase reconciliaba contra la tónica
   * VIEJA —todavía no había cambiado— y la corrección no llegaba hasta el compás siguiente.
   * Medido en ska (semilla 7, 200 s): exactamente UN compás bitonal por cada cambio, seis en
   * la canción, y en el peor 84 clips con 715 notas sonando en la tónica de antes.
   * Devuelve cuántos clips ha movido.
   */
  // Entre el traslado y el traslado ± 12, el que deja más notas dentro del banco (a igualdad, el más corto).
  function trasladoQueMasCabe(notas, traslado, suelo, techo) {
    const caben = (desplazamiento) => notas.filter((nota) => {
      const altura = Number(nota.pitch) + desplazamiento;
      return (!Number.isFinite(suelo) || altura >= suelo) && (!Number.isFinite(techo) || altura <= techo);
    }).length;
    return [traslado, traslado - 12, traslado + 12].reduce((mejor, desplazamiento) => (caben(desplazamiento) > caben(mejor) ? desplazamiento : mejor), traslado);
  }

  // LO QUE EL ACOMPAÑAMIENTO ESCUCHÓ VIAJA CON LA TRANSPOSICIÓN (2026-11-08, censo completo: medieval, acompañamiento que
  // escucha «otra versión» del solista 9 → 19 %; chillout 69-82 % y celta 70 % al definitivo, de antes). EnsembleListening
  // recuerda al solista por una huella de alturas absolutas, y reconciliarTonicaDeClips transporta los dos clips sin
  // tocarla: tras modular, el acompañamiento «había escuchado» a un solista que ya no existía. Quien lo escuchó antes de
  // transportar lo sigue escuchando después: huella de antes → huella de después. Medido: medieval, chillout, celta → 100 %.
  function llevarLoQueSeEscucho(huellasTranspuestas) {
    if (!huellasTranspuestas.size) return;
    for (const clipQueEscucha of arrangementState.clips) {
      const midiQueEscucha = clipQueEscucha && clipQueEscucha.midiClipId && window.midiClips ? window.midiClips[clipQueEscucha.midiClipId] : null;
      if (!midiQueEscucha) continue;
      if (huellasTranspuestas.has(midiQueEscucha.__leadQueEscucho)) midiQueEscucha.__leadQueEscucho = huellasTranspuestas.get(midiQueEscucha.__leadQueEscucho);
      if (huellasTranspuestas.has(midiQueEscucha.__leadQueDobla)) midiQueEscucha.__leadQueDobla = huellasTranspuestas.get(midiQueEscucha.__leadQueDobla);
    }
  }

  function reconciliarTonicaDeClips(tonicaPcNueva) {
    if (window.AUTODJ_TRANSPONER_EN_MODULACION === false) return 0;
    if (!Number.isFinite(Number(tonicaPcNueva))) return 0;
    if (!arrangementState || !Array.isArray(arrangementState.clips)) return 0;
    const cancionViva = Number(state.autoComposerSongCounter) || 0;
    let transpuestos = 0;
    const huellaDelLead = window.EnsembleListening?.huellaDelLead;   // ver llevarLoQueSeEscucho
    const huellasTranspuestas = new Map();
    for (const cT of arrangementState.clips) {
      if (!cT || !window.esClipReescribiblePorElMotor(cT) || isAudioArrangementClip(cT)) continue;
      const tidT = String(cT.trackId || '').toLowerCase();
      if (!isAutoDjMelodicTrackId(cT.trackId) && !/(bass|sub|808)/.test(tidT)) continue;
      // UNA PIEZA POR TECLA NO SE TRANSPORTA (2026-11-09, Asia 🏯): en percusion-asia la 36 es el gong y la 38 el kempur;
      // subirlas dos semitonos es cambiar de instrumento, no de tonalidad. Lo mismo vale para metal-perc y el taller.
      const bancoPorTeclas = typeof window.getGenreTrackInstrument === 'function'
        ? String(window.getGenreTrackInstrument(String(state.autoComposerGenre || ''), cT.trackId) || '') : '';
      if (/^(percusion-asia|metal-perc|taller)$/.test(bancoPorTeclas)) continue;
      const genRootT = Number(cT.__genRoot);
      if (!Number.isFinite(genRootT)) continue;
      if (Number.isFinite(Number(cT.__genSong)) && Number(cT.__genSong) !== cancionViva) continue;
      let deltaT = ((tonicaPcNueva - (((genRootT % 12) + 12) % 12)) % 12 + 12) % 12;
      if (deltaT === 0) continue;
      if (deltaT > 6) deltaT -= 12;
      const mcT = cT.midiClipId && window.midiClips ? window.midiClips[cT.midiClipId] : null;
      if (!mcT || !Array.isArray(mcT.notes) || !mcT.notes.length) continue;
      // TRANSPONER NO PUEDE SACAR AL INSTRUMENTO DE SU TESITURA (2026-09-15, el vigía del
      // usuario en classical: CINCO pistas fuera de registro a la vez y todas por POCO —
      // organ 64 con ventana 60, brass 64/59, strings 76/71, winds 78/76, lead 88/86). El
      // patrón lo delataba: no es un generador desmandado, es que el viaje tonal sube todo
      // +3 o +5 y lo que estaba justo bajo el techo del banco lo rebasa. La cara `oscuro`
      // de la misma sesión, con `transpuestos 0`, no disparaba ninguna alarma.
      // El acotado de aquí era 24-100, o sea el rango MIDI ENTERO: no protege de nada, y a
      // partir de ahí la nota la estira o la pliega la red de emergencia (se ve en el
      // informe: "bucle 3.3s", "transpuesta +3st"). Se pliega por OCTAVAS a la ficha del
      // banco, que conserva la nota del acorde y el papel de la voz. Modular y no `while`
      // a propósito: check:instrumentos cuenta los pliegues a mano y bloquea si crecen.
      // Sin ficha (presets de síntesis, que no tienen tesitura) se comporta como antes.
      const fichasDeBanco = window.FichasDeInstrumento;
      const bancoDeLaPista = (typeof window.getGenreTrackInstrument === 'function')
        ? window.getGenreTrackInstrument(String(state.autoComposerGenre || ''), cT.trackId) : null;
      const tesituraDelBanco = (fichasDeBanco && bancoDeLaPista && typeof fichasDeBanco.tesituraDe === 'function')
        ? fichasDeBanco.tesituraDe(bancoDeLaPista) : null;
      // La ficha da `grave`/`aguda` (fichas-de-instrumento.js); se leía `min`/`max`, que no existen, y esta guarda no
      // actuaba nunca (2026-11-07). Se aceptan los dos nombres.
      const techoReal = tesituraDelBanco && Number.isFinite(tesituraDelBanco.aguda ?? tesituraDelBanco.max) ? (tesituraDelBanco.aguda ?? tesituraDelBanco.max) : null;
      const sueloReal = tesituraDelBanco && Number.isFinite(tesituraDelBanco.grave ?? tesituraDelBanco.min) ? (tesituraDelBanco.grave ?? tesituraDelBanco.min) : null;
      const dentroDeSuTesitura = (pitch) => {
        if (Number.isFinite(techoReal) && pitch > techoReal) {
          const octavasDeMas = Math.ceil((pitch - techoReal) / 12);
          const bajada = pitch - (octavasDeMas * 12);
          // Solo si al bajar no se cae por debajo del suelo (un banco de menos de una
          // octava no se puede satisfacer: ahí es mejor dejarlo y que avise el vigía).
          if (!Number.isFinite(sueloReal) || bajada >= sueloReal) return bajada;
        }
        if (Number.isFinite(sueloReal) && pitch < sueloReal) {
          const octavasDeMenos = Math.ceil((sueloReal - pitch) / 12);
          const subida = pitch + (octavasDeMenos * 12);
          if (!Number.isFinite(techoReal) || subida <= techoReal) return subida;
        }
        return pitch;
      };
      // EL CLIP ENTERO A LA MISMA OCTAVA (2026-11-07, lector `paralelas`, cuerdas de lofi): plegar nota a nota invertía
      // cada acorde que rozaba el borde —una 4.ª Mi♭-La♭ elegida para no ir en quintas paralelas bajaba −2 y su voz de abajo
      // subía sola una octava: La♭-Mi♭, la 5.ª paralela otra vez— y rompía la conducción del escritor. Primero se busca, entre
      // el traslado y el traslado ± 12, el que deja más notas dentro del banco (a igualdad, el más corto); solo lo que aun
      // así no cabe se pliega suelto.
      const huellaAntes = typeof huellaDelLead === 'function' ? huellaDelLead(mcT.notes) : null;
      const notasConAltura = mcT.notes.filter((nT) => Number.isFinite(Number(nT.pitch)));
      const trasladoDelClip = trasladoQueMasCabe(notasConAltura, deltaT, sueloReal, techoReal);
      for (const nT of notasConAltura) {
        const transpuesta = Math.max(24, Math.min(100, Math.round(Number(nT.pitch) + trasladoDelClip)));
        nT.pitch = dentroDeSuTesitura(transpuesta);
      }
      // EL VOICING ABIERTO SOBREVIVE A LA MODULACIÓN (2026-10-26, censo BARRO-GRAVE pad+pad en asiandub templo y
      // tabla-step: 44-48-53 en la cadena y 39-43-48 sonando). Esta transposición corre por compás, FUERA de la cadena
      // de acabado, y una tríada que el abridor había dejado limpia por encima de Do3 baja −5 y mete dos voces
      // cerradas en el grave; nadie la volvía a mirar. Se le pasa el mismo abridor (idempotente: solo toca lo que
      // roza bajo Do3 en pistas de sostén y teclados), para que lo que suena sea lo que la cadena decidió.
      if (window.VoicingAbiertoEnElGrave && typeof window.VoicingAbiertoEnElGrave.aplicar === 'function') {
        try { window.VoicingAbiertoEnElGrave.aplicar(cT); } catch (e) { window.RedDeFallos?.avisar(e, 'VoicingAbiertoEnElGrave tras modular'); }
      }
      // El viaje tonal sube +3 o +5 fuera de la cadena: el techo firme del violín se revisa aquí (medido: 81 → 86 en tuneB).
      try { window.FraseBajoElTecho?.aplicarAlAtril?.(cT); } catch (e) { window.RedDeFallos?.avisar(e, 'FraseBajoElTecho tras modular'); }
      // LAS RAÍCES POR COMPÁS VIAJAN CON LAS NOTAS (2026-09-07): se transponían las notas
      // y la traza pero no midiClip.__chordRootPerBar, así que todo lo que lee las raíces
      // del clip después (la ficha del auditor, el detector de acorde, quien reencaje
      // sobre ellas) las veía en la tónica vieja: "bitonalidad" que solo estaba en el metro.
      if (Array.isArray(mcT.__chordRootPerBar)) {
        mcT.__chordRootPerBar = mcT.__chordRootPerBar.map((r) => (Number.isFinite(Number(r)) ? Number(r) + deltaT : r));
      }
      if (Array.isArray(mcT.__chordRootSegundaMitad)) {
        mcT.__chordRootSegundaMitad = mcT.__chordRootSegundaMitad.map((r) => (Number.isFinite(Number(r)) ? Number(r) + deltaT : r));
      }
      mcT.modifiedAt = Date.now();
      cT.__genRoot = genRootT + deltaT;
      // La traza del clip sigue diciendo con qué tónica se ESCRIBIÓ: se desplaza con
      // las notas, o la ficha (audita-genero) mediría lo transpuesto contra la vieja.
      if (cT.__compositionTrace && typeof cT.__compositionTrace === 'object') {
        const trT = cT.__compositionTrace;
        if (Number.isFinite(Number(trT.phraseRoot))) trT.phraseRoot = Number(trT.phraseRoot) + deltaT;
        if (Number.isFinite(Number(trT.chordRootMidi))) trT.chordRootMidi = Number(trT.chordRootMidi) + deltaT;
        if (Number.isFinite(Number(trT.macroBaseRoot))) trT.macroBaseRoot = Number(trT.macroBaseRoot) + deltaT;
        trT.transpuestoPorModulacion = (Number(trT.transpuestoPorModulacion) || 0) + deltaT;
      }
      transpuestos += 1;
      if (huellaAntes) huellasTranspuestas.set(huellaAntes, huellaDelLead(mcT.notes));
    }
    llevarLoQueSeEscucho(huellasTranspuestas);
    if (transpuestos) {
      const fr = (window.__autoDjFrescura = window.__autoDjFrescura || {});
      fr.transpuestosPorModulacion = (fr.transpuestosPorModulacion || 0) + transpuestos;
    }
    return transpuestos;
  }

  // LA VENTANA NUEVA SE SIEMBRA ANTES DE SONAR (2026-12-25). El cabezal volvía al 0 al acabar el arreglo
  // (scheduler.js) y la siembra no llegaba hasta el paso 15 de ESE compás: el primero de cada ventana sonaba con la
  // batería sola —ni bajo, ni acordes, ni lead— en mitad de un pico. Medido con el orden de pasos del directo: techno
  // compases 110 y 111, disco 96-97 y 192-193. Lo llama run-sequencer-step al cerrar el último compás de la ventana,
  // con los dos relojes ya en el compás que viene.
  // SOLO ABRE LA VENTANA: el mantenimiento de ese compás corre en su paso 15, como todos. Corría aquí también, y los
  // gestos del compás que viene (risers, ecos, barridos) salían un compás antes, encima de los del que acaba.
  runAutoDjBarMaintenance.abrirLaVentanaSiguiente = function abrirLaVentanaSiguiente() {
    const estado = window.state;
    const pasosPorCompas = Number(window.STEPS);
    const largo = Math.round(Number(window.arrangementState?.length) || 0);
    if (!estado || !estado.autoComposerEnabled || estado.autoComposerSongwriterMode === false) return false;
    if (!window.arrangementState?.enabled || window.arrangementState.loopEnabled || largo <= 1) return false;
    if (Number(estado.playbackStepCounter) < largo * pasosPorCompas) return false;
    try {
      // Bajo estrés el compositor se salta un compás de cada dos: si se saltó el último, la frase está sin completar.
      completarLaFraseDeLaVentana(largo - 1, largo);
      if (Number(estado.playbackStepCounter) < Number(window.arrangementState.length) * pasosPorCompas) {
        window.MotorDelPlan?.garantizar?.(largo);
        return false;
      }
      estado.playbackStepCounter = 0;
      estado.autoComposerWindowStartBar = Math.floor((Number(estado.autoComposerTransportAbsoluteStep) || 0) / pasosPorCompas);
      sembrarElArranqueDeLaVentana(0);
    } catch (error) { window.RedDeFallos?.avisar(error, 'la ventana siguiente del arreglo'); }
    return true;
  };

  window.runAutoDjBarMaintenance = runAutoDjBarMaintenance;
  window.reconciliarTonicaDeClips = reconciliarTonicaDeClips;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] runAutoDjBarMaintenance cargado');
})();
