/**
 * AUTO DJ — Control de loudness por MEDIDOR (lazo cerrado).
 *
 * Antes el nivel del AutoDJ era estático por género (buses 1.5/1.7 fijos) y se confiaba
 * en comp/soft-clip/ceiling para no saturar → la mezcla vivía pegada al limitador,
 * aplastando transientes. Aquí cerramos el lazo: cada compás medimos el master REAL
 * (peak/LUFS/crest) y ajustamos suavemente un TRIM que escala los pre-gains de bus.
 *
 * El medidor está POST-limiter (masterOutputGain → analyser), así que el PEAK siempre
 * está pegado al techo y NO sirve como señal de "está fuerte". La señal buena es el
 * CREST (truePeak−rms = cuánto respira / cuánto aplasta el limitador) + LUFS (loudness):
 * crest bajo = la mezcla vive machacada contra el limitador → bajar; crest alto + flojo
 * = hay aire que aprovechar → subir poco a poco. Asimétrico (baja rápido, sube lento) →
 * protege transientes sin bombear.
 *
 * Opt-out: window.AUTODJ_METER_LOUDNESS = false. Target: window.AUTODJ_METER_LUFS_TARGET.
 */
(function () {
  'use strict';

  function clampLocal(v, lo, hi) {
    const c = window.clamp;
    return typeof c === 'function' ? c(v, lo, hi) : Math.max(lo, Math.min(hi, v));
  }

  // Límites del trim: puede bajar más (−4.4 dB) de lo que sube (+1 dB). El objetivo no
  // es subir loudness sino EVITAR machacar el limitador; subir es secundario y prudente.
  // 0.6 (−4,4 dB) era el "baja poco a poco y sube de trompicón" que el usuario persiguió
  // durante días: el lazo fundía las secciones fuertes 5 % por tick y el reroll lo
  // devolvía a 1 de golpe. Ahora el recorrido máximo es −2,5 dB y el paso, suave.
  const TRIM_MIN = 0.75;
  const TICKS_ALTO_ANTES_DE_BAJAR = 3;   // un fill o un break con crest bajo no debe mover el fader
  let ticksDemasiadoAlto = 0;
  const TRIM_MAX = 1.28;   // antes 1.12 (+1dB): el lazo solo bajaba y nunca recuperaba loudness → "mezcla floja". Más margen al alza.

  // Géneros DINÁMICOS/ACÚSTICOS: no deben empujarse a loudness comercial (−10 LUFS) porque
  // viven de la dinámica (ornamentación árabe, brushes de jazz, contrabajo...). Empujarlos
  // los saturaba ("arabic antes sonaba más limpio"). Para ellos: target más bajo + techo de
  // trim casi neutro → conservan headroom y aire. El resto sí va a loudness comercial.
  const DYNAMIC_GENRES = new Set(['arabic', 'indian', 'nativeamerican', 'jazz', 'blues', 'bossanova', 'soul', 'ambient', 'lofi', 'chillout', 'newage', 'classical', 'orchestral', 'cinematic', 'world']);
  function isDynamicGenreNow() {
    return DYNAMIC_GENRES.has(String((typeof state !== 'undefined' && state && state.autoComposerGenre) || '').toLowerCase());
  }

  /**
   * ¿Toca dejar SUBIR el trim en esta fase? (07-27, "drum&bass empieza bajo de volumen y
   * luego se ha subido demasiado").
   *
   * La ventana de asentamiento de 10 s cubre el arranque, pero no una INTRO larga ni un
   * BREAK: ahí el material está bajo A PROPÓSITO —es dramaturgia— y el lazo lo interpreta
   * como "flojo, hay headroom" y empuja hacia arriba. Cuando después entra el drop, que ya
   * viene fuerte de por sí, el trim está alto y el conjunto se pasa. Justo el patrón que se
   * oye: empieza flojo y acaba demasiado alto.
   *
   * La BAJADA sigue activa en todas las fases: protegerse de machacar el limitador no puede
   * depender de la sección. Solo se congela la subida.
   */
  function puedeSubirEnEstaFase() {
    const fase = String((typeof state !== 'undefined' && state && state.autoComposerMacroPhase) || '').toLowerCase();
    if (!fase) return true;
    return !/(intro|break|outro|build|prechorus)/.test(fase);
  }

  function autoDjMeterLoudnessTick() {
    if (window.AUTODJ_METER_LOUDNESS === false) return;
    if (typeof state === 'undefined' || !state) return;
    if (!state.autoComposerEnabled || !state.playing) return;
    // NO MEDIR EN PLENO CAMBIO DE GÉNERO — las dos guardas que su lazo gemelo (auto-mix-meter.js)
    // ya lleva y este no (auditoría 08-03). Durante el dip la música baja A PROPÓSITO (×0.72,
    // transitions.js) y el lazo la lee "enterrada" → sube el trim cada compás = TRINQUETE, el
    // mismo que en el gemelo se midió en vivo subiendo 1.09→1.24 en 6 cambios ("se sube el
    // volumen y se satura").
    // La ventana de asentamiento de abajo NO cubre este caso: se ancla en
    // autoComposerGenreLastChangeAtMs, que en la ruta DJ-crossfade se escribe al FINAL del
    // crossfade, mientras el dip empieza al principio. Durante todo el dip el ancla sigue
    // siendo la del cambio anterior, ya caducada.
    if (window.__genreCrossfadeActive) return;
    if (window.GenreTransition && typeof window.GenreTransition.isInProgress === 'function'
        && window.GenreTransition.isInProgress()) return;
    // VENTANA DE ASENTAMIENTO (fix "el volumen empieza bajo, sube, baja y se estabiliza"): el nivel
    // bajo tras cambio de género/arranque es DRAMATURGIA (dip+intro); el lazo de loudness lo
    // "corregía" hacia arriba y luego el anti-clip lo recortaba = sube-baja. 10s de tregua.
    const settleAnchorLoud = Math.max(
      Number(typeof autoComposerGenreLastChangeAtMs !== 'undefined' ? autoComposerGenreLastChangeAtMs : 0) || 0,
      Number(typeof lastTransportStartAtMs !== 'undefined' ? lastTransportStartAtMs : 0) || 0);
    if (settleAnchorLoud > 0 && performance.now() - settleAnchorLoud < 10000) return;
    if (typeof getMasterMeterStats !== 'function') return;
    if (typeof audioCtx === 'undefined' || !audioCtx) return;

    // Refresca los TARGET base por género ANTES de aplicar el trim, para que los knobs en
    // vivo (p.ej. window.HARDTECHNO_MUSIC_BASE) tengan efecto INMEDIATO sin esperar a un
    // cambio de género. updateBusPreGainsForGenre es idempotente y barato; deja
    // state.autoDjMusicBusTarget/DrumsBusTarget frescos, que es justo lo que lee este lazo.
    if (typeof updateBusPreGainsForGenre === 'function') updateBusPreGainsForGenre();
    if (typeof drumsBusPreGainNode === 'undefined' || !drumsBusPreGainNode) return;
    if (typeof musicBusPreGainNode === 'undefined' || !musicBusPreGainNode) return;

    const stats = getMasterMeterStats();
    // Sin señal medible (medidor inactivo / silencio) → no tocar nada.
    if (!stats || !(stats.peakDb > -110)) return;

    // LUFS REAL (2026-10-16, PLAN-DIEZ F1.2): lufsApprox era RMS − 0,7 de 2.048 muestras, sin
    // ponderación K ni compuertas, y leía 1,9-4,2 dB por DEBAJO del BS.1770 según el género
    // (techno 1,9 · grunge 3,1 · celta 4,2, calibrado contra ffmpeg): el lazo creía floja una
    // mezcla ya fuerte y la empujaba contra el limitador. El corto (3 s) es la ventana que un
    // lazo lento debe mirar; hasta que el worklet tenga 3 s, cae al viejo. Knob: LUFS_REAL_EN_EL_LAZO.
    const lufsReal = Number(stats.lufsCorto);
    const usaReal = window.LUFS_REAL_EN_EL_LAZO !== false && Number.isFinite(lufsReal) && lufsReal > -90;
    let lufs = usaReal ? lufsReal : Number(stats.lufsApprox);
    // LEY POST DEL VOLUMEN (2026-08-05): el fader del usuario vive AGUAS ARRIBA del
    // medidor (masterUserVolGain, post-limitador) — sin compensar, bajar el volumen
    // haría creer al lazo que la mezcla está floja y empujaría los buses (guerra
    // usuario↔lazo). Se descuenta el volumen del LUFS medido; el CREST es un cociente
    // y no lo afecta.
    // Suelo 0,01 (12-07): es el volumen más bajo que suena desde el mando; con el suelo viejo (0,05) por debajo se descontaba
    // de menos y el lazo creía floja la mezcla.
    const volPedido = Math.max(0.01, Math.min(1.5, Number(window.state?.masterVol) || 1));
      // Por encima de 100 % se descuenta lo que el máster CONCEDE, no lo pedido (30-09): si
      // no había margen y se concedió 0 dB, descontar los 3,5 pedidos le diría al lazo que la
      // mezcla está floja y subiría los buses contra el mismo saturador que se quería evitar.
      const empujeConcedido = Number(window.MasterChain?.empujeEfectivoDelUsuario?.());
      const volUsuario = volPedido <= 1 ? volPedido : (Number.isFinite(empujeConcedido) ? empujeConcedido : volPedido);
      lufs -= 20 * Math.log10(volUsuario);
    const crest = Number(stats.crestDb);
    if (!Number.isFinite(lufs) || !Number.isFinite(crest)) return;

    const dynamicGenre = isDynamicGenreNow();
    // En MÓVIL bajamos el objetivo de loudness y el techo de trim: el altavoz del móvil
    // SATURA con el nivel comercial (-10 LUFS) que en desktop suena limpio (el master es
    // idéntico en ambas plataformas, pero el altavoz pequeño no tiene headroom). Darle
    // ~2.5 dB más de aire evita que el soft-clip del master se machaque → sin saturación.
    // Ajustable con window.AUTODJ_METER_LUFS_TARGET. Solo afecta a móvil; desktop intacto.
    const mobile = Boolean(IS_MOBILE_DEVICE);
    // DUROS DE BOMBO (2026-09-11): su makeup de club baja a 1,0 (mastering-chain.js) para que el máster
    // deje de aplastarlos; sin rebajar también su objetivo, este lazo recuperaría esos ~2 dB subiendo los
    // buses — contra el mismo limitador. Objetivo −2 dB y techo de trim casi neutro, como los dinámicos.
    // dubstep AÑADIDO (2026-09-14, oído: "suena como un poco sucio… todo el rato", con el informe
    // del panel en la mano). Su firma en vivo era exactamente la de este lazo peleándose con el
    // limitador: LUFS −14,5 · crest **6,9** · **meterTrim 1.28, o sea PEGADO a TRIM_MAX**. Con el
    // objetivo comercial (−10) y un LUFS real de −14,5 se cumplen las dos condiciones de subida
    // (crest > 6,0 y lufs < −12,5), así que el lazo empuja los buses hasta el tope contra un
    // máster que ya no da más — y el crest cae a 6,4 (visto en el vigía: "+2.1 dB peak→peak,
    // crest 6.5 → 6.4"). Mismo caso que los duros de bombo de al lado.
    // Por qué dubstep y no cualquier género: su grave no es un golpe, es CONTINUO — el sub
    // (`bass_synth`) suena el 61,9 % del tiempo (medido con --solo), así que sube el LUFS sin que
    // el crest aguante. Con el reese dueño de 120-800 Hz, lo que se machaca se oye como suciedad.
    // OJO: esto NO se puede validar con `oido:render` — el lazo no corre en offline (los renders
    // daban crest 7,7-8,2 y en directo es 6,5-6,9). Se juzga en vivo, con el panel.
    // drumandbass AÑADIDO (2026-10-04): con la evidencia que faltaba —eval:volumen, el 27 % de sus muestras en
    // la rodilla del soft-clip— el máster le quitó el empuje de club (mastering-chain, GENEROS_DUROS_DE_BOMBO).
    // Sin esta fila, este lazo recuperaba esos ~3,5 dB subiendo los buses hasta TRIM_MAX contra el limitador.
    // techno AÑADIDO (2026-10-05): mismo paso en mastering-chain (crest 5,8 contra 10,6-15,2 de temas reales).
    const generoDelLazo = String(state.autoComposerGenre || '').toLowerCase();
    // La lista de los duros es la del máster (un solo dueño, 2026-10-11); el regex queda solo de reserva.
    const listaDelMaster = window._autoDjMasteringChain && window._autoDjMasteringChain.esGeneroSinEmpujeDeClub;
    const duroDeBombo = (typeof listaDelMaster === 'function' ? listaDelMaster(generoDelLazo)
      : (/^(hardtechno|industrial|gabber|hardcore|dubstep|drumandbass)$/.test(generoDelLazo)
        || generoDelLazo === 'techno'))
      // house AÑADIDO (2026-10-11): mastering-chain le retira el empuje en el cuerpo (HOUSE_CON_RELIEVE); sin esta
      // fila el lazo subiría los buses del groove hasta TRIM_MAX y volvería a dejarlo contra el limitador.
      || (window._autoDjMasteringChain && typeof window._autoDjMasteringChain.tieneRelieveDeMaster === 'function'
        && window._autoDjMasteringChain.tieneRelieveDeMaster(generoDelLazo))
      ;   // 10-11: + los de RELIEVE_DE_MASTER (dark ya viene en la lista del máster)
    // NUNCA −10 DE BASE (2026-10-17, PLAN-DIEZ F2.4). La ronda nocturna midió pop −10,9 · reggaeton −10,2 · acid −10,2
    // · drill −11,7 LUFS con crestas de 4-5 dB, y el lazo no los veía como «demasiado alto»: su objetivo de base era el
    // comercial de 2019 (−10) con +3 dB de tolerancia, o sea que solo bajaba por encima de −7. Los discos de hoy van
    // a −14 (plataformas) y el club a −11/−12; y lo que de verdad decide el nivel aquí es el drive del máster, no este
    // lazo (medido: trim 1,00-1,04 en los siete géneros). Objetivos: dinámicos −14 · club/duros −12 · resto −12.
    // Knob: LOUDNESS_OBJETIVO_DOCE = false → la base vuelve a −10 y la tolerancia a +3.
    const baseDoce = window.LOUDNESS_OBJETIVO_DOCE !== false;
    // PSYTRANCE CON EL CLUB (2026-12-15, «que las mezclas no hagan saltos»): techno, trance y house se miden en vivo a
    // −17,3…−19,9 LUFS y psytrance a −13…−15. Con el −12 de todos, el lazo dejaba a psytrance fuerte (y al bajarle el
    // empuje del máster lo recuperaba subiendo el trim); con el objetivo del resto del club, lo baja hasta su suelo.
    const objetivoPropio = generoDelLazo === 'psytrance' ? (mobile ? -18.5 : -17) : null;
    const lufsTarget = Number.isFinite(Number(window.AUTODJ_METER_LUFS_TARGET))
      ? Number(window.AUTODJ_METER_LUFS_TARGET)
      : objetivoPropio !== null ? objetivoPropio
      : (dynamicGenre ? (mobile ? -15 : -14)
        : duroDeBombo ? (mobile ? -14.5 : -12)
          : baseDoce ? (mobile ? -13.5 : -12)
            : (mobile ? -12.5 : -10));   // dinámicos: target más bajo = no se machacan
    state.autoDjLufsObjetivo = lufsTarget;   // lo lee la ronda de fallos (y quien quiera pintarlo)
    // Techo de trim: dinámicos casi neutro (no empujar loudness); el resto a tope comercial.
    // En móvil se recorta para que el lazo no infle los pre-gains de bus hasta saturar.
    // FUSIÓN, SIN EMPUJE DEL LAZO (2026-10-04, "a veces se baja o se sube de golpe"). Medido 8 min en directo:
    // sus caras suenan muy distinto (de −20 a −9 LUFS en la misma fase); en las flojas el trim trepaba a TRIM_MAX
    // (1,28, +2,1 dB) y ahí se quedaba, también al cambiar de canción, así que la cara fuerte siguiente entraba con
    // esos +2,1 dB encima —−9 LUFS, cresta 3,9— y el lazo tardaba ~25 s en bajarla: un golpe de volumen que se
    // asienta. Con el techo de los duros (1,08) la fuerte entra a su nivel.
    // DUB, LO MISMO (2026-12-15): el técnico de dub calla media banda por frases (−4…−8 dB medidos); el lazo subía en
    // el hueco y la banda entera volvía con ese empuje encima. Techo de los duros mientras toca la mesa.
    const fusionSinEmpuje = String(state.autoComposerGenre || '').toLowerCase() === 'fusion' || window.TecnicoDeDub?.activo?.() === true;
    const trimMaxGenre = (dynamicGenre || duroDeBombo || fusionSinEmpuje) ? (mobile ? 1.0 : 1.08) : (mobile ? 1.08 : TRIM_MAX);
    // crest objetivo: por debajo = machacado por el limitador; por encima = respira.
    const SQUASH = baseDoce ? 5.0 : 4.5;   // F2.4: una cresta de 4,6 (reggaeton medido) ES aplastamiento
    const HEALTHY = 5.5;   // antes 7.5: condición de subida demasiado estricta → nunca subía. Más permisiva (sigue protegida por SQUASH).

    let trim = Number(state.autoDjMeterTrim);
    if (!Number.isFinite(trim) || trim <= 0) trim = 1;

    // Decisión (asimétrica). Post-limiter el peak no informa; manda el CREST.
    // Tolerancia +3 dB (antes +1,5): el estribillo de un género calibrado a su pregain
    // vive legítimamente por encima del objetivo; el lazo no es un fader de sección.
    // Con el objetivo en −12 la tolerancia baja a +2: el estribillo sigue cabiendo (−10) y el lazo ya actúa donde
    // antes callaba (F2.4; con el knob apagado, +3 como siempre).
    const demasiadoAlto = crest < SQUASH || lufs > lufsTarget + (baseDoce ? 2 : 3);
    ticksDemasiadoAlto = demasiadoAlto ? ticksDemasiadoAlto + 1 : 0;
    if (demasiadoAlto && ticksDemasiadoAlto >= TICKS_ALTO_ANTES_DE_BAJAR) {
      trim *= 0.98;            // −0,18 dB por tick (antes −0,45 dB): protege sin aplanar
    } else if (puedeSubirEnEstaFase()
               && crest > HEALTHY + 0.5 && lufs < lufsTarget - 2.5) {
      // RECUPERACIÓN DE LOUDNESS CONTROLADA: el lazo SÍ sube, pero solo cuando hay headroom
      // CLARO (crest bien por encima del sano) y el material está claramente flojo. Antes
      // estaba off porque "subía hasta pisar todo": eso pasaba al trepar hacia el target
      // comercial con paso rápido. Aquí el paso es lento (1.004), el techo lo limita
      // trimMaxGenre (dynamic casi neutro), y el SQUASH de arriba baja RÁPIDO en cuanto el
      // crest cae → recupera el loudness perdido sin machacar.
      trim *= 1.006;
    }
    trim = clampLocal(trim, TRIM_MIN, trimMaxGenre);
    state.autoDjMeterTrim = trim;

    // ARBITRAJE (2026-07-08): este lazo NO escribe el nodo. Publica su trim en
    // state.autoDjMeterTrim y el ÚNICO dueño del preGain (updateBusPreGainsForGenre)
    // lo aplica como un factor más del producto target×medidor×fusión×presencia.
    // Antes había una segunda escritura aquí (tc 0.3) con base×trim A SECAS: cada
    // compás re-apuntaba el nodo a un valor SIN fusionTrim ni presenceTrim, deshaciendo
    // el trim de fusión y el presence-guard que el dueño acababa de aplicar.
    try {
      updateBusPreGainsForGenre();
    } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
  }

  window.autoDjMeterLoudnessTick = autoDjMeterLoudnessTick;
  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoDjMeterLoudness] Modulo cargado (lazo de loudness por medidor)');
})();
