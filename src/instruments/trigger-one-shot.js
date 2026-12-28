/**
 * AUTO-MIGRATED: triggerInstrumentOneShotAt (Fase 3)
 */
(function() {
  'use strict';

  // Corte real de cada voz de sample, acumulado por banco (en state, no en window: el censo de globals no crece).
  function anotarCorteDeSample(banco, corte) {
    try {
      const estadisticas = state.__sampleCutoffStats || (state.__sampleCutoffStats = {});
      const fila = estadisticas[banco] || (estadisticas[banco] = { n: 0, suma: 0, min: Infinity, max: 0 });
      fila.n += 1; fila.suma += corte; fila.min = Math.min(fila.min, corte); fila.max = Math.max(fila.max, corte);
    } catch (e) { window.RedDeFallos?.avisar(e, 'estadística de corte de sample'); }
  }
  // Un WaveShaper por voz que Chrome suelta al desconectarlo (src/core/audio-pool.js, 02-10).
  const shaperDeVoz = (contexto) => (window._audioPool && window._audioPool.shaperDeVoz ? window._audioPool.shaperDeVoz(contexto) : contexto.createWaveShaper());

  // SUELO DE VOLUMEN QUE RESPETA EL SILENCIO (2026-07-30).
  //
  // Las tres rutas de voz multiplicaban por `Math.max(0.05..0.10, trackVolume)`. El suelo está
  // para que una pista mezclada MUY bajita no desaparezca del todo, y para eso es razonable.
  // Pero también resucitaba el 0: una pista que la orquestación calla a propósito seguía
  // sonando a −26 dB (0,05) o −20 dB (0,10). Ni sonaba ni callaba — un fantasma que enturbia la
  // mezcla sin llegar a oírse como instrumento. Es la queja literal del usuario: "apenas se
  // oyen". Ahora el cero es cero y el suelo sigue protegiendo todo lo demás.
  // EL SUELO RESUCITABA A LOS MUERTOS (2026-07-31, medido con medirSalidas en techno).
  //
  // Este suelo existía para que "una pista mezclada muy bajita no desaparezca del todo", y con
  // esa intención parece razonable. El problema es a QUÉ se lo aplicaba: `Math.max(0.10, v)`
  // levanta CUALQUIER cosa a 0,10, incluidas las pistas que alguien apagó a propósito.
  //
  // Medido en techno: `theremin` con el fader a 0,0001 —o sea apagado por el force-off del
  // runtime estable— sonando a −30,3 dB, MÁS ALTO que los chords (−34,1), el synth_stab (−46,9)
  // y el pad (−48,0), que sí tienen fader de verdad. Lo mismo con `sawblade`. Y no es cosa de un
  // género: pasa en todos, también en las bandas, porque el apagado por volumen minúsculo es el
  // mecanismo estándar en todo el proyecto. Son fantasmas a −20 dB por encima de las capas
  // legítimas, y explican buena parte del "está todo embarrado y no oigo los instrumentos".
  //
  // Se quita el suelo: el volumen de pista se respeta EXACTAMENTE. Nadie mezcla a 0,0001 —eso es
  // una orden de apagado, no una decisión de mezcla— y una pista a 0,05 debe sonar a 0,05.
  // Los ceros del gobernador de respiración no crean agujeros secos porque no son ceros: la
  // convergencia los baja gradualmente (0,24 → 0,12 → 0,06…), o sea un desvanecido, no un corte.
  // El corte seco solo pasa con un cero EXPLÍCITO del usuario, y ese se atiende en
  // track-step-trigger, donde se sabe distinguir quién lo puso.
  // Las dos PeriodicWave de la voz de síntesis —la sierra sincronizada por ratio y las sierras de fase libre— se construyen
  // en src/audio/wavetable.js (2026-11-18, movidas tal cual: son matemática con caché, no tocan la nota).
  const periodicWaveDeSync = (ctx, ratioPedido) => window.Wavetable.periodicWaveDeSync(ctx, ratioPedido);
  const sierraDeFaseLibre = (ctx, voz) => window.Wavetable.sierraDeFaseLibre(ctx, voz);

  /**
   * Fuentes de motor de la voz de síntesis (frentes 0-2, docs/PLAN-SINTESIS-2026-09-09.md):
   * FM de cuatro operadores, voz por formantes y modulador en anillo. Devuelve el nodo que
   * sustituye a osc1 hacia el paneo y las voces montadas (o null). Sacado de
   * reproducirVozSynth tal cual por el guardián de tamaño de función.
   */
  // La sílaba del coro (voz-formante.js) se elige antes del ataque: su consonante pide uno corto
  // (bajo un ataque de 260 ms no se oiría). Solo acorta, nunca alarga.
  function silabaYAtaqueDelSinte(cfg, pista, tiempo, ataque) {
    const silabaDeVoz = (String(cfg.motor || "") === "formante" && window.VozFormante?.silabaPara)
      ? window.VozFormante.silabaPara({ genero: state.autoComposerGenre, pista, tiempo }) : null;
    return { silabaDeVoz, synthAttack: silabaDeVoz?.ataqueMax ? Math.min(ataque, Math.max(0.004, silabaDeVoz.ataqueMax)) : ataque };
  }
  function montarFuentesDeMotor(c) {
    const { audioCtx, cfg, frente0, isOrganVoice, osc1, osc2, frequency, synthVelocity, time, synthDuration, nodosAuxiliaresVoz } = c;
    let osc1Output = c.osc1Output;
    // PRESUPUESTO (2026-09-09, medido en vivo tras los frentes 0-2: hilo de audio 63 % de un
    // núcleo frente al 11 % de referencia). Los motores nuevos son lujo por voz —la FM son
    // cinco osciladores, los formantes cuatro biquads más ruido y LFO— y entran en el mismo
    // gobernador que el abanico supersaw: CON carga (≥40 % de voces) la voz cae al sustractivo
    // de siempre; BAJO carga alta (≥55 %) se quitan también anillo y sync. En móvil real sólo
    // con MOTORES_EN_MOVIL=true. El
    const movilReal = (typeof isRealMobileAudioDevice === "function") ? isRealMobileAudioDevice()
      : (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE);
    const lujoPermitido = frente0 && !c.vozConCarga && !window.__VOZ_ECONOMICA && (!movilReal || false);
    // FRENTE 2 — FM DE CUATRO OPERADORES (`motor: 'fm'`, ver src/audio/fm-operadores.js): los
    // operadores SUSTITUYEN a osc1/osc2 como fuente (siguen creados y arrancados, pero sin
    // conectar: coste despreciable y la limpieza de la voz no cambia); la envolvente global, el
    // filtro y el bus siguen igual. La velocidad de la nota abre el índice de modulación.
    // FRENTE 4 — CUERDA FÍSICA (`motor: 'cuerda'`, ver src/audio/cuerda-fisica.js): guía de ondas
    // en AudioWorklet. Devuelve null mientras el módulo carga (primeras notas de un contexto
    // nuevo) o si el worklet no está disponible: la voz cae al sustractivo y la siguiente entra.
    let vozCuerda = null;
    if (lujoPermitido && !isOrganVoice && String(cfg.motor || "") === "cuerda" && window.CuerdaFisica && cfg.cuerda) {
      vozCuerda = window.CuerdaFisica.construir(audioCtx, cfg.cuerda, frequency, synthVelocity, time, synthDuration, c.deslizEscritoSemis);
      if (vozCuerda) {
        osc1Output = vozCuerda.salida;
        nodosAuxiliaresVoz.push(...vozCuerda.nodos);
      }
    }
    // FRENTE 3 — WAVETABLE CON BARRIDO (`motor: 'wavetable'`, ver src/audio/wavetable.js): cuatro
    // ondas por tabla y la posición que las recorre por envolvente, velocidad o al tempo. Como la
    // FM, sustituye a osc1/osc2 y al unísono (las ondas de la tabla ya son cuatro osciladores).
    let vozWt = null;
    if (lujoPermitido && !vozCuerda && !isOrganVoice && String(cfg.motor || "") === "wavetable" && window.Wavetable && cfg.wt) {
      vozWt = window.Wavetable.construir(audioCtx, cfg.wt, frequency, synthVelocity, time, synthDuration);
      if (vozWt) {
        osc1Output = vozWt.salida;
        nodosAuxiliaresVoz.push(...vozWt.nodos);
      }
    }
    let vozFm = null;
    if (lujoPermitido && !vozWt && !isOrganVoice && String(cfg.motor || "") === "fm" && window.FmOperadores && cfg.fm4) {
      vozFm = window.FmOperadores.construir(audioCtx, cfg.fm4, frequency, synthVelocity, time, synthDuration);
      if (vozFm) {
        osc1Output = vozFm.salida;
        nodosAuxiliaresVoz.push(...vozFm.nodos);
      }
    }
    // FRENTE 1 — VOZ POR FORMANTES (`motor: 'formante'`, ver src/audio/voz-formante.js): la
    // fuente sigue siendo osc1/osc2 (sierra, con unísono, drift y spread) y la envolvente la de
    // siempre; el tracto vocal (F1-F4, aspiración, vibrato retardado, morph de vocal) se
    // inserta entre los osciladores y el paneo. Las voces de unísono (osc3/oscU) entran también
    // por el tracto: un coro son varias gargantas, no varias sierras junto a una boca.
    let vozFormante = null;
    if (lujoPermitido && !isOrganVoice && String(cfg.motor || "") === "formante" && window.VozFormante) {
      vozFormante = window.VozFormante.construir(audioCtx, cfg, time, synthDuration, c.silabaDeVoz);
      if (vozFormante) {
        osc1Output.connect(vozFormante.entrada);
        osc2.connect(vozFormante.entrada);
        osc1Output = vozFormante.salida;
        if (vozFormante.vibratoProfundidad) {
          vozFormante.vibratoProfundidad.connect(osc1.detune);
          vozFormante.vibratoProfundidad.connect(osc2.detune);
        }
        nodosAuxiliaresVoz.push(...vozFormante.nodos);
      }
    }
    // SILBIDO (voz-formante.js): la boca mueve la afinación (octava, entrada, ligado, vibrato) y pone el aire.
    // Fuera del presupuesto de lujo: sin él el silbido sonaría una octava por debajo de su sitio.
    if (!isOrganVoice && String(cfg.motor || "") === "silbido" && window.VozFormante?.silbar) {
      const silbido = window.VozFormante.silbar(audioCtx, { afinaciones: [osc1.detune, osc2.detune], frecuencia: frequency, tiempo: time, duracion: synthDuration, pista: c.pista });
      if (silbido) { osc1Output.connect(silbido.mezcla); osc1Output = silbido.mezcla; nodosAuxiliaresVoz.push(...silbido.nodos); }
    }
    // Frente 0 — MODULADOR EN ANILLO (`ring: { ratio, mix }`): osc1 multiplicado por un seno a
    // frequency×ratio (ratios no enteros = campanas y clang metálico; el bajo sucio del dubstep
    // con ratio 0,5). `mix` reparte entre seco y anillo. Nodos: un oscilador, cuatro ganancias.
    if (lujoPermitido && !c.vozBajoCarga && !isOrganVoice && cfg.ring && Number.isFinite(Number(cfg.ring.ratio))) {
      const ringOsc = audioCtx.createOscillator();
      ringOsc.type = "sine";
      ringOsc.frequency.setValueAtTime(Math.max(1, frequency * Number(cfg.ring.ratio)), time);
      const ringGain = audioCtx.createGain();
      ringGain.gain.value = 0;                 // la multiplicación: el seno mueve la ganancia
      ringOsc.connect(ringGain.gain);
      const mixAnillo = Math.max(0, Math.min(1, Number(cfg.ring.mix ?? 0.5)));
      const ringSeco = audioCtx.createGain(); ringSeco.gain.value = 1 - mixAnillo;
      const ringMojado = audioCtx.createGain(); ringMojado.gain.value = mixAnillo;
      const ringSuma = audioCtx.createGain();
      osc1Output.connect(ringGain); ringGain.connect(ringMojado); ringMojado.connect(ringSuma);
      osc1Output.connect(ringSeco); ringSeco.connect(ringSuma);
      osc1Output = ringSuma;
      ringOsc.start(time);
      ringOsc.stop(time + Math.max(0.06, synthDuration));
      ringOsc.onended = () => {
        for (const n of [ringOsc, ringGain, ringSeco, ringMojado, ringSuma]) { try { n.disconnect(); } catch (e) { void e; /* ya suelto */ } }
      };
      nodosAuxiliaresVoz.push(ringOsc, ringGain, ringSeco, ringMojado, ringSuma);
    }
    // vozWt y vozCuerda se tratan como la FM: son la fuente entera, sin osc2 ni unísono encima.
    return { osc1Output, vozFm: vozFm || vozWt || vozCuerda, vozFormante };
  }

  function sueloDeVolumen(volumenDePista) {
    const v = Number(volumenDePista);
    return Number.isFinite(v) && v > 0 ? v : 0;
  }

  const pendingSpecificRealBankLoads = new Set();

  function requestSpecificRealBankPreload(bankKey) {
    const key = normalizeRealSamplerBankKey(bankKey || "none");
    // Antes del «ya pedido»: la nota que suena sin su banco lo adelanta en la cola aunque ya esté encolado.
    if (typeof marcarBancoQueSuena === "function") marcarBancoQueSuena(key);
    if (!key || key === "none" || pendingSpecificRealBankLoads.has(key)) return;
    if (typeof preloadInstrumentBanks !== "function") return;
    pendingSpecificRealBankLoads.add(key);
    // No invalida la tanda de precarga del género en curso: la generación de
    // cancelación solo la avanza GenreTransition al cambiar de género.
    preloadInstrumentBanks([key]).finally(() => {
      pendingSpecificRealBankLoads.delete(key);
    }).catch(() => {
      pendingSpecificRealBankLoads.delete(key);
    });
  }

  // SATURACIÓN DE METAL: una trompeta/metal tiene armónicos de más por el ZUMBIDO del
  // labio — ese "filo metálico" NO se consigue con brillo (EQ agudo = aire/flauta) sino
  // con saturación suave (waveshaper) que añade armónicos en medios-agudos. Curva tanh
  // suave (no distorsión), cacheada.
  let _brassSatCurve = null;
  function getBrassSaturationCurve() {
    if (_brassSatCurve) return _brassSatCurve;
    const n = 1024;
    const c = new Float32Array(n);
    const k = 2.0;
    for (let i = 0; i < n; i += 1) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(k * x) / Math.tanh(k);
    }
    _brassSatCurve = c;
    return c;
  }

  // AMPLI POR VOZ para guitarra eléctrica (sample real o preset synth). El saturador
  // GLOBAL es compartido por todos los instrumentos, así que no puede distorsionar solo
  // la guitarra; cada nota lleva su propio ampli. Cadena tipo Marshall:
  //   preamp (empuja a clipar) → highpass (aprieta graves) → waveshaper (crunch con el
  //   DRIVE del género) → COMPRESOR (SOSTIENE la nota: sin esto el ataque distorsiona
  //   pero el sustain se limpia al decaer = "empieza a atronar y luego guitarrillas de
  //   gremlin") → cuerpo ~320Hz + medios ~900Hz (la "voz" Marshall) → cabinet lowpass
  //   ~4.6kHz (corta el fizz/agudos chillones) → nivel. Devuelve los nodos para limpiar.
  /**
   * Posición 0..1 del campo dentro del rango de su género, tal y como la calculó
   * pickGuitarToneForGenre y la dejó viajando en el tono. Null si no viene: sin la
   * referencia del rango, el valor crudo no dice nada (5.500 Hz es brillante en blues y
   * apagado en metal) y aquí no se inventa variación a ciegas.
   */
  function posicionDeCampoDelTono(tono, campo) {
    const valor = tono && tono.pos && Number(tono.pos[campo]);
    return Number.isFinite(valor) ? Math.max(0, Math.min(1, valor)) : null;
  }

  /**
   * Traslada el color sorteado de la canción al cabinet, la presencia y el cuerpo del
   * ampli, como desviación alrededor de los valores calibrados (ver la nota larga en
   * connectGuitarVoiceAmp). Una canción "oscura" del rango baja la pantalla y recorta
   * agudos; una "brillante" la abre. Los topes son deliberadamente estrechos: buscamos
   * que dos canciones no suenen idénticas, no convertir el ampli en otro ampli.
   */
  function aplicarColorDeCancionAlAmp(nodoCab, nodoPresencia, nodoCuerpo) {
    const tono = window.state && window.state.autoComposerAmpTone;
    if (!tono) return;
    // El valor CALIBRADO se guarda en el propio nodo la primera vez y todo se calcula
    // siempre desde él. Sin esto, cada refresco de canción multiplicaría sobre el valor ya
    // modulado y el ampli derivaría canción tras canción hasta el disparate — el mismo
    // error de "valor idiomático que deriva" que ya mordió en este motor.
    const desdeBase = (nodo, campo) => {
      if (!nodo || !nodo[campo]) return null;
      const claveBase = `__ngmBase_${campo}`;
      if (!Number.isFinite(nodo[claveBase])) nodo[claveBase] = nodo[campo].value;
      return nodo[claveBase];
    };
    try {
      const posBrillo = posicionDeCampoDelTono(tono, 'lpCutoff');
      const baseCab = desdeBase(nodoCab, 'frequency');
      if (posBrillo !== null && baseCab !== null) {
        // ±18% alrededor de la pantalla calibrada: audible entre canciones, lejos del fizz.
        nodoCab.frequency.value = baseCab * (0.82 + 0.36 * posBrillo);
      }
      const posPresencia = posicionDeCampoDelTono(tono, 'presAmt');
      const basePres = desdeBase(nodoPresencia, 'gain');
      if (posPresencia !== null && basePres !== null) {
        // ±2 dB en el estante de agudos: el "aire" del ampli.
        nodoPresencia.gain.value = basePres + (posPresencia - 0.5) * 4;
      }
      const posCuerpo = posicionDeCampoDelTono(tono, 'bodyAmt');
      const baseCuerpo = desdeBase(nodoCuerpo, 'gain');
      if (posCuerpo !== null && baseCuerpo !== null) {
        // ±2 dB en la campana de 280 Hz: cuánto pecho tiene la guitarra esta canción.
        nodoCuerpo.gain.value = baseCuerpo + (posCuerpo - 0.5) * 4;
      }
    } catch (e) { window.RedDeFallos?.avisar(e, "el color es un extra: nunca debe impedir que suene la guitarra"); }
  }

  // ── CANAL DE AUDIO POR PISTA MELÓDICA (2026-08-15) ──────────────────────────────────
  // El motor tiene DOS módulos de producción enteros que no suenan —continuous-automation
  // y production-fx (trance gate, delay throw de canal, stutter)— y los dos por la misma
  // causa: buscan el canal de la pista en `window.channels`, que solo contiene cinco
  // (kick, snare, hihat, bass, clap). Las pistas melódicas nunca han tenido canal de audio:
  // su sonido se construye por VOZ, nota a nota, y cada voz se conecta directamente al bus.
  // Sin un nodo persistente por pista no hay nada que automatizar, así que aquellos módulos
  // salían por la puerta sin montar nada.
  //
  // Esto NO recablea el enrutado, y es deliberado: hay cuatro rutas de salida distintas
  // (amp de guitarra, bajo, acústicos, resto) y sus destinos están elegidos por oído — el
  // bajo y los acústicos evitan `instrumentBus` porque su cadena global les come el cuerpo
  // (el arpa sonaba a cascabeles). Tocar eso para ganar un punto de automatización sería
  // cambiar lo que ya está validado a cambio de una promesa.
  //
  // Lo que se hace es interponer UN GainNode por (contexto, pista, destino), con ganancia
  // unitaria y conectado a ese MISMO destino. La señal recorre exactamente el mismo camino
  // y suena igual —una ganancia de 1 es transparente—, pero ahora existe un asa por pista
  // que el gate y el stutter pueden agarrar. Registro por contexto en WeakMap, como el amp
  // compartido: el render offline de la radio crea un ctx por trozo y se limpia solo.
  //
  // Se expone con la forma `{ sidechainGain: <nodo> }` porque es la que ya esperan los
  // consumidores (`ch.sidechainGain.gain`): así production-fx los encuentra sin cambiar su
  // código de automatización, solo su lookup.
  // Knob: window.CANAL_MELODICO_POR_PISTA = false → vuelve a conectar la voz al bus directo.
  const canalesMelodicosPorCtx = new WeakMap();

  function getCanalMelodicoDePista(ctx, trackId, destino) {
    if (window.CANAL_MELODICO_POR_PISTA === false || !ctx || !destino || !trackId) return null;
    let porPista = canalesMelodicosPorCtx.get(ctx);
    if (!porPista) { porPista = new Map(); canalesMelodicosPorCtx.set(ctx, porPista); }
    // La clave incluye el DESTINO: la misma pista puede salir por dos rutas distintas
    // (una voz de guitarra por el amp y un acústico directo a la suma) y cada una necesita
    // su propio nodo, o el segundo se llevaría la señal del primero a otro bus.
    const clave = String(trackId) + '→' + (destino.__ngmIdBus || (destino.__ngmIdBus = 'b' + (canalesMelodicosPorCtx.__n = (canalesMelodicosPorCtx.__n || 0) + 1)));
    let canal = porPista.get(clave);
    if (canal) {
      despertarCanal(canal);
      dormirCanalesSinUso(ctx, porPista);
    }
    if (!canal) {
      try {
        // CADENA DEL CANAL, y todos sus nodos nacen TRANSPARENTES: ganancia 1, filtro
        // abierto a 20 kHz, paneo centrado y send de reverb a cero. Mientras nadie los
        // automatice, la señal sale idéntica a como entró — que es la condición para
        // poder meter esto en el camino de audio de todas las voces melódicas sin cambiar
        // el sonido de nada. Lo que aportan es superficie: un asa por pista para el gate
        // (ganancia), para la respiración de espacio (paneo y reverb) y para el delay
        // throw, gestos que hasta ahora no tenían dónde agarrarse porque las pistas
        // melódicas no tienen canal (ver la nota larga de arriba).
        const nodo = ctx.createGain();
        nodo.gain.value = 1;
        const filtro = ctx.createBiquadFilter();
        filtro.type = 'lowpass';
        filtro.frequency.value = 20000;      // abierto = inaudible
        filtro.Q.value = 0.7;
        // SIN PANNER, y esto lo decidió una medición, no una preferencia. La primera
        // versión metía un StereoPanner centrado en la cadena, dando por hecho que pan=0 es
        // transparente. NO lo es con material MONO —que es lo que son casi todas estas
        // voces—: medido con señal controlada en un OfflineAudioContext, la misma cadena
        // cuesta exactamente −3,010 dB con fuente mono y 0,000 dB con fuente estéreo.
        // Tres decibelios en todas las voces melódicas del motor a cambio de poder ondular
        // el paneo es un pésimo negocio. El filtro sí es transparente (0,000 dB medido).
        // Si algún día se quiere el paseo de paneo, hay que compensar la ley del panner
        // sabiendo cuántos canales trae la fuente, y eso es otro trabajo.
        // CORTE DE GRAVES DEL ACOMPAÑAMIENTO (2026-09-08, "sale más densa y sucia que un
        // disco"). Pad, teclas, acordes, arp, cuerdas y órgano salían de banda completa: un
        // pad con fundamental en 65-130 Hz y sus armónicos de sierra se suma al bajo y al
        // bombo en la octava donde ya no cabe nadie más, y el máster (drive/fuzz) lo
        // intermodula todo. La regla de cualquier mezcla: solo bajo y bombo por debajo de
        // ~100 Hz. Un biquad POR PISTA (no por voz: este canal se crea una vez), solo en
        // los roles de acompañamiento; lead, bajo y percusión no pasan por aquí. En los
        // géneros donde el pad ES el grave (ambient, newage, clásica, órbita, sueño) se deja
        // abierto. Knob: CORTE_GRAVES_ACOMPANAMIENTO_HZ (def 110; 0 = sin corte).
        // `textur` AÑADIDO (2026-09-21, techno "feria"): la CAMA (`texture`) es un colchón
        // —el MISMO papel que el pad— pero su nombre no estaba en la lista, así que era la
        // ÚNICA capa de acompañamiento que conservaba la fundamental y competía con el bajo
        // y el bombo en la octava donde ya no cabe nadie. Medida en techno deep-dub, sola y
        // sin estela: graves −0,23 / medios −13,99 = un SEGUNDO BAJO lento, no una cama. Con
        // el corte vuelve a ser lo que dice su diseño: medios graves (110-480 Hz), no
        // fundamental.
        // POR GÉNERO Y SIGUIENDO AL GÉNERO (2026-10-11): las etapas y la frecuencia las pone
        // CorteDeGraves (src/audio/corte-de-graves.js) — house corta a 160 Hz y 24 dB/oct.
        const cortesDeGraves = window.CorteDeGraves ? window.CorteDeGraves.montar(ctx, trackId, nodo) : null;
        // El piano eléctrico de house con mordida y a su nivel (src/audio/rhodes-de-house.js): solo la pista de acordes.
        const rhodesDeHouse = window.RhodesDeHouse ? window.RhodesDeHouse.montar(ctx, trackId, cortesDeGraves ? cortesDeGraves.salida : nodo) : null;
        (rhodesDeHouse ? rhodesDeHouse.salida : (cortesDeGraves ? cortesDeGraves.salida : nodo)).connect(filtro);
        // Armónicos en paralelo del bajo sintético (src/audio/bajo-con-medios.js): en edm el grave suena aquí, no en el canal `bass`.
        if (trackId === 'bass_synth') window.BajoConMedios?.cablear(ctx, nodo, filtro, 'bass_synth');
        const ultimo = filtro;
        // EL FADER DE LA PISTA, EN EL NODO (2026-10-06): lo mueve src/instruments/fader-melodico.js
        // (setChannelVolume y cada voz al arrancar); la velocidad ya no multiplica por el canal.
        const fader = ctx.createGain();
        fader.gain.value = window.FaderMelodico ? window.FaderMelodico.inicial(trackId) : 1; // ver fader-melodico.js
        ultimo.connect(fader);
        // El lado del acompañamiento (estereo-por-fuente.js) va tras el fader; las anclas, directas al destino.
        const entradaDelLado = window.EstereoPorFuente ? window.EstereoPorFuente.cablear(ctx, trackId, fader, destino) : null;
        if (!entradaDelLado) fader.connect(destino);
        // Eco a tempo del lead y las secuencias en el club (src/audio/eco-de-club.js): nace a cero.
        window.EcoDeClub?.montarEnvio(ctx, trackId, fader);
        // SEND de reverb en PARALELO (no en serie): el envío no puede robarle señal a la
        // salida seca. A cero por defecto — el espacio del instrumento ya lo pone
        // instrumentReverbSend aguas arriba; esto es solo para ondular POR PISTA.
        let envioReverb = null;
        const busDeReverb = window.instrumentReverbSend;
        if (busDeReverb) {
          envioReverb = ctx.createGain();
          // SEND BASE POR GÉNERO Y PISTA (2026-09-03, dictamen trap/drill/reggaetón: "reverb
          // larga SOLO en la melody, el resto seco"). Los sends por instrumento no saben de
          // pistas; este canal por pista sí. Nace a 0 salvo en la tabla: la melody urbana
          // flota en la cola y el 808 y los hats siguen secos. Knob: window.REVERB_SEND_POR_PISTA
          // (misma forma { genero: { pista: 0..1 } }) para probar sin recompilar.
          const REVERB_SEND_BASE = { trap: { melody: 0.32, lead: 0.22 }, drill: { melody: 0.30, lead: 0.2 }, reggaeton: { melody: 0.24, lead: 0.18 }, hiphop: { melody: 0.16 } };
          const generoSend = String(window.state?.autoComposerGenre || '').toLowerCase();
          const tablaSend = (window.REVERB_SEND_POR_PISTA && window.REVERB_SEND_POR_PISTA[generoSend]) || REVERB_SEND_BASE[generoSend] || null;
          const baseSend = tablaSend ? Number(tablaSend[String(trackId).toLowerCase()]) : 0;
          envioReverb.gain.value = Number.isFinite(baseSend) ? Math.max(0, Math.min(1, baseSend)) : 0;
          fader.connect(envioReverb); // post-fader: el envío sigue al fader
          envioReverb.connect(busDeReverb);
        }
        // INSERTO DE MODULACIÓN (chorus/flanger/tremolo por pista): lo monta y lo gobierna
        // production-fx, que es quien lo usa — ver montarInsertoDeModulacion allí.
        const insertoMod = typeof window.ProductionFx?.montarInsertoDeModulacion === 'function'
          ? window.ProductionFx.montarInsertoDeModulacion(ctx, ultimo, fader, nodo)
          : null;
        canal = {
          sidechainGain: nodo, gain: nodo,
          filter: filtro,
          corteGraves: cortesDeGraves,
          fader,
          pan: null,     // ver arriba: el panner costaba 3 dB en mono
          postReverbSend: envioReverb,
          mod: insertoMod,
          // Adónde sale la rama seca (filtro → destino). Solo se lee: lo usa la mesa de
          // referencias (referencias-sonido.html) para intercalar efectos de prueba por pista.
          destino,
          // A qué nodo está conectado el fader de verdad (el lado del estéreo por fuente, o el destino): dormir y
          // despertar desconectan y reconectan ESTE; desconectar `destino` cuando hay lado lanzaba (10-17).
          salidaDelFader: entradaDelLado || destino,
          __pista: String(trackId),
          // Marca para continuous-automation: el CUTOFF de estas pistas ya lo mueve
          // deltaCutoffContinuo por voz, así que no debe ondularse también aquí (serían
          // dos respiraciones sobre lo mismo). El paneo y la reverb sí son suyos.
          __esMelodico: true,
          busDeReverb: envioReverb ? busDeReverb : null,
          ultimoUso: ctx.currentTime,
          dormido: false,
        };
        porPista.set(clave, canal);
        // El coro de la Juno y el ensemble de las cuerdas de máquina (src/audio/coro-de-maquina.js): en paralelo, nace suelto.
        window.CoroDeMaquina?.montar(ctx, trackId, canal);
        // El Leslie del órgano y el phaser de los setenta (altavoz-y-phaser.js), y la placa de las teclas (placa-de-estudio.js).
        window.AltavozYPhaser?.montar(ctx, trackId, canal);
        window.PlacaDeEstudio?.montar(ctx, trackId, canal);
      } catch (e) { return null; }
    }
    return canal;
  }

  // CANALES DORMIDOS (02-10): sin notas en CANAL_DORMIDO_S, el canal (y sus modulaciones) se desconecta de la
  // salida y vuelve con la siguiente nota, el mismo objeto. Medido en ambient tras 9 géneros: +34 filtros y +16
  // constantes procesándose sin sonar.
  const CANAL_DORMIDO_S = 180;
  const CANAL_DORMIDO_CON_CORTES_S = 30;   // con el vigía ya aliviando no se puede pagar tres minutos lo del género anterior
  const REVISION_DE_CANALES_S = 15;
  let ultimaRevisionDeCanales = 0;

  function despertarCanal(canal) {
    canal.ultimoUso = canal.filter.context.currentTime;
    if (!canal.dormido) return;
    canal.dormido = false;
    try {
      (canal.fader || canal.filter).connect(canal.salidaDelFader || canal.destino);
      if (canal.postReverbSend && canal.busDeReverb) canal.postReverbSend.connect(canal.busDeReverb);
    } catch (e) { window.RedDeFallos?.avisar(e, 'despertar un canal de pista'); }
  }

  function dormirCanalesSinUso(ctx, porPista) {
    if (ctx.currentTime - ultimaRevisionDeCanales < REVISION_DE_CANALES_S) return;
    if (typeof ctx.startRendering === 'function') return; // un render offline es corto y no se lo pasea nadie
    ultimaRevisionDeCanales = ctx.currentTime;
    const esperaS = window.VigiaDeFluidez?.sostieneElAlivio?.() ? CANAL_DORMIDO_CON_CORTES_S : CANAL_DORMIDO_S;
    for (const canal of porPista.values()) {
      if (!canal || canal.dormido || ctx.currentTime - canal.ultimoUso < esperaS) continue;
      canal.dormido = true;
      try {
        (canal.fader || canal.filter).disconnect(canal.salidaDelFader || canal.destino);
        if (canal.postReverbSend && canal.busDeReverb) canal.postReverbSend.disconnect(canal.busDeReverb);
      } catch (e) { window.RedDeFallos?.avisar(e, 'dormir un canal de pista'); }
    }
  }

  /** Registro vivo de canales melódicos del contexto actual, por nombre de pista.
   *  Con `{ todos: true }` devuelve la LISTA completa: una pista puede tener un canal por ruta
   *  de salida, y quien intercala efectos (la mesa de referencias) necesita todos, no el primero. */
  function canalesMelodicosActivos(opciones) {
    const ctx = window.audioCtx;
    const porPista = ctx && canalesMelodicosPorCtx.get(ctx);
    if (opciones && opciones.todos) return porPista ? [...porPista.values()].filter(Boolean) : [];
    if (!porPista) return {};
    const salida = {};
    for (const canal of porPista.values()) {
      // Si una pista tiene varias rutas, se queda la primera: al gate le basta con un asa.
      if (canal && canal.__pista && !salida[canal.__pista]) salida[canal.__pista] = canal;
    }
    return salida;
  }

  /** Destino final de una voz melódica: su canal de pista si existe, o el bus de siempre. */
  function salidaDeVozMelodica(ctx, trackId, destino) {
    const canal = getCanalMelodicoDePista(ctx, trackId, destino);
    if (canal && window.FaderMelodico) window.FaderMelodico.seguir(canal, ctx, trackId); // el nodo sigue al estado en cada voz
    if (canal && canal.corteGraves && window.CorteDeGraves) window.CorteDeGraves.seguir(canal.corteGraves); // el corte sigue al género
    return (canal && canal.sidechainGain) ? canal.sidechainGain : destino;
  }

  window.getCanalMelodicoDePista = getCanalMelodicoDePista;
  window.canalesMelodicosActivos = canalesMelodicosActivos;


  // La voz del ampli cuando una pantalla grabada hace de pantalla (familia rock). Ver las dos notas.
  function vozDelAmpliConPantalla({ lowShelf, body, preLP, cab2 }) {
    // LA VOZ DE PANTALLA YA LA PONE LA PANTALLA (2026-10-20, «las guitarras de rock suenan
    // cutres», queja repetida). El estante de graves (+4 a 200 Hz), el cuerpo (+8 a 280 Hz) y
    // el corte a 3,4 kHz ANTES de distorsionar se calibraron cuando dos biquads hacían de
    // pantalla; con la 4x12 grabada se suman a su propia resonancia. Medido contra las tres
    // canciones de referencias/rock: la mezcla de hard-rock con 5-10 dB de menos entre 1 y
    // 4 kHz —donde vive una guitarra distorsionada— y de más en 100-250 Hz: guitarra tras
    // una manta. Con la pantalla, la voz del ampli queda casi plana y el preLP se abre (el
    // shaper ya va a 4x y la pantalla corta por encima de 5 kHz).
    // Knob: window.GUITAR_PANTALLA_VOZ_NEUTRA = false vuelve a la voz de biquads.
    if (window.GUITAR_PANTALLA_VOZ_NEUTRA !== false) {
      lowShelf.gain.value = 0;
      body.gain.value = Number.isFinite(Number(window.GUITAR_PANTALLA_CUERPO)) ? Number(window.GUITAR_PANTALLA_CUERPO) : 2;
      preLP.frequency.value = Number(window.GUITAR_PANTALLA_PRELP) || 6500;
    }
    // LA MORDIDA DE LAS REFERENCIAS (2026-10-24, separando con demucs la pista de guitarras de seis referencias de thrash,
    // groove metal, crossover y punk): la guitarra de verdad tiene su 2-4 kHz a −6/−11 dB de su
    // total y el 125 a −8/−12; la nuestra, a −19/−26 y −5. Ni la pantalla (otra V30: +1 dB) ni abrir el corte de
    // 9 kHz ni más ganancia (+1-3 dB) llegaban: con la voz neutra, la toma limpia de Emily por la 4x12 sale OSCURA y
    // con boom, y además más alta que en las referencias (−3 frente a −6/−10 dB de la mezcla): fuerte y sorda, «cutre».
    // Presencia en la pantalla (estante a 2,6 kHz) y menos boom (graves y cuerpo abajo). El color de canción varía
    // alrededor de estos valores. Knobs: GUITARRA_MORDIDA_DE_REFERENCIA = false · GUITARRA_PRESENCIA_DB (def 9).
    if (window.GUITARRA_MORDIDA_DE_REFERENCIA !== false) {
      cab2.gain.value = Number.isFinite(Number(window.GUITARRA_PRESENCIA_DB)) ? Number(window.GUITARRA_PRESENCIA_DB) : 9;
      cab2.frequency.value = Number(window.GUITARRA_PRESENCIA_HZ) || 2600;
      lowShelf.gain.value = -3;
      body.gain.value = Math.min(body.gain.value, -1);
    }
  }

  function connectGuitarVoiceAmp(ctx, srcNode, drive, outTarget, reverbSend, levelMul, claveDePista) {
    const nodes = [];
    // (El interruptor GUITAR_AMP_ENABLED para oír la guitarra sin ampli: knob retirado el 2026-10-13 (sin tocar en 30+ días; la historia de git guarda la otra rama).)
    // AMPLI LIGERO en móvil real/lite (auditoría 07-15 "cañeros se atascan en móvil"):
    // la cadena completa son 11 nodos + WaveShaper 4x + DynamicsCompressor POR NOTA —
    // con 16 downstrokes/compás de punk a ~180 BPM es el DSP más caro del set y no
    // tenía ningún gate. En ligero: 6 nodos (pre→tight→preLP→shaper 2x→pantalla→post),
    // sin compresor por voz ni EQ de 4 bandas. El carácter (drive+tight+anti-alias+
    // pantalla) se conserva; se pierde escultura fina de medios que en un altavoz de
    // móvil no se aprecia. Knob: window.GUITAR_AMP_LITE (true fuerza, false desactiva).
    const ampLigero = window.GUITAR_AMP_LITE === true
      || (window.GUITAR_AMP_LITE !== false
        && (window.__NGM_REAL_MOBILE === true || window.AUDIO_ENGINE_LITE === true || window.HONEST_MOBILE_MODE === true));
    try {
      const makeCurve = window.makeDistortionCurve || (window.MasterChain && window.MasterChain.makeDistortionCurve);
      const d = Number.isFinite(drive) ? drive : 60;
      const preGain = ctx.createGain();
      // Preamp ajustable (window.GUITAR_AMP_PREAMP, def más suave que antes para no
      // generar tanto armónico agudo que aliasee = gremlin).
      const preampDiv = Number(window.GUITAR_AMP_PREAMP) || 24;
      preGain.gain.value = 1 + d / preampDiv;                   // preamp
      const lowcut = ctx.createBiquadFilter();
      // Tight del tono de canción (apriete de graves PRE-distorsión por género,
      // p.ej. metal ~110-150Hz, blues ~60-90Hz); fallback al 90Hz clásico.
      const songTightHz = Number(window.state?.autoComposerAmpTone?.tightHz);
      // Suelo del tight ajustable en vivo (window.GUITAR_TIGHT_FLOOR): subirlo
      // (~115-130 Hz) quita a las guitarras el barro grave que TAPA AL BAJO sin
      // afectar a su cuerpo audible (el carving clásico bajo↔guitarra).
      const tightFloor = Number(window.GUITAR_TIGHT_FLOOR) || 0;
      lowcut.type = 'highpass';
      lowcut.frequency.value = Math.max(Number.isFinite(songTightHz) ? songTightHz : 90, tightFloor);
      // PRE-LOWPASS (clave anti-gremlin): banda-limita la señal ANTES de distorsionar,
      // así la distorsión NO genera armónicos por encima de Nyquist que rebotan como
      // ruido metálico inarmónico (aliasing). Cuanto más bajo, menos gremlin.
      const preLP = ctx.createBiquadFilter();
      // 2800→4200: con el drive ya contenido (cap≈10) el aliasing no aprieta y el
      // caparrón a 2.8k dejaba la guitarra SORDA ("sin claridad"); 4.2k deja pasar
      // el ataque/twang (zona de rock limpio de dedos 2-5k) sin reabrir el gremlin.
      preLP.type = 'lowpass'; preLP.frequency.value = Number(window.GUITAR_AMP_PRELP) || 3400; preLP.Q.value = 0.7;
      const shaper = shaperDeVoz(ctx);
      if (makeCurve) shaper.curve = makeCurve(d);
      // 4x: menos aliasing. En móvil 2x: el 4x cuadruplica el coste del nodo más caro
      // de la cadena y el preLP ya contiene el gremlin.
      // Por VOZ (cuando no hay ampli compartido): se toma el valor del momento y NO se registra en la lista global de
      // saturadores vigilados (registrar uno por nota la hacía crecer sin fin y cada nota la recorría entera: 11-03).
      shaper.oversample = window.oversampleDeVoz?.(ampLigero ? '2x' : '4x') ?? (ampLigero ? '2x' : '4x');
      if (ampLigero) {
        const cabLite = ctx.createBiquadFilter();
        cabLite.type = 'lowpass'; cabLite.frequency.value = Number(window.GUITAR_AMP_LOWPASS) || 3500; cabLite.Q.value = 0.7;
        const postLite = ctx.createGain();
        postLite.gain.value = 0.66 * (Number.isFinite(levelMul) && levelMul > 0 ? levelMul : 1); postLite.__ngmRolAmp = 'post';
        srcNode.connect(preGain); preGain.connect(lowcut); lowcut.connect(preLP); preLP.connect(shaper);
        // Rol propio (no 'cab'): el color por canción no toca la cadena ligera y así sigue; la
        // emoción sí la busca para velar la guitarra también en móvil.
        cabLite.__ngmRolAmp = 'cab-ligero';
        shaper.connect(cabLite); cabLite.connect(postLite);
        postLite.connect(outTarget);
        if (reverbSend) { try { postLite.connect(reverbSend); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
        nodes.push(preGain, lowcut, preLP, shaper, cabLite, postLite);
        return nodes;
      }
      const comp = ctx.createDynamicsCompressor();             // SUSTAIN (clave)
      comp.threshold.value = -26; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25; comp.knee.value = 6;
      // CUERPO (graves-medios) y AGUDOS ajustables por oído sin recargar:
      //   window.GUITAR_AMP_BODY   (dB de cuerpo, def 7)
      //   window.GUITAR_AMP_LOWPASS (Hz de la pantalla; más BAJO = menos agudos/gremlin, def 3200)
      const bodyGainDb = Number.isFinite(Number(window.GUITAR_AMP_BODY)) ? Number(window.GUITAR_AMP_BODY) : 8;
      // 3200→4600: la pantalla a 3.2k ahogaba el ataque ("sin claridad", faltaba el twang de
      // rock limpio y de rock de estadio); 4.6k abre el twang y la voz cantarina sin fizz (el drive
      // contenido + 4x oversample mantienen el gremlin a raya).
      const lowpassHz = Number(window.GUITAR_AMP_LOWPASS) || 3500;
      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf'; lowShelf.frequency.value = 200; lowShelf.gain.value = 4;          // graves gordos
      const body = ctx.createBiquadFilter();
      body.type = 'peaking'; body.frequency.value = 280; body.Q.value = 0.6; body.gain.value = bodyGainDb; // cuerpo
      const mid = ctx.createBiquadFilter();
      // Medios CON VOZ (referencias del usuario: rock limpio de dedos, rock de estadio, crossover — todas
      // piden medios presentes y articulados, nada scooped). Knob: GUITAR_AMP_MID.
      const midGainDb = Number.isFinite(Number(window.GUITAR_AMP_MID)) ? Number(window.GUITAR_AMP_MID) : 4;
      mid.type = 'peaking'; mid.frequency.value = 800; mid.Q.value = 0.8; mid.gain.value = midGainDb;
      const cab = ctx.createBiquadFilter();
      cab.type = 'lowpass'; cab.frequency.value = lowpassHz; cab.Q.value = 0.7;  // pantalla: corta fizz/gremlin
      const cab2 = ctx.createBiquadFilter();
      // -6→-3.5: el estante mataba el aire por encima de 2.6k (parte del "sin
      // claridad"); -3.5 doma la aspereza sin apagar el twang. Knob: GUITAR_AMP_HISHELF.
      const hishelfDb = Number.isFinite(Number(window.GUITAR_AMP_HISHELF)) ? Number(window.GUITAR_AMP_HISHELF) : -7;
      cab2.type = 'highshelf'; cab2.frequency.value = 2600; cab2.gain.value = hishelfDb;
      const postGain = ctx.createGain();
      // levelMul: el nivel POR VOZ debe aplicarse AQUÍ (post-amp) — el compresor
      // del ampli se come cualquier recorte a la entrada (la lección del bass 7:1;
      // medido 2026-07-10: trim −7.5 dB pre-amp = −2 dB reales en el comping).
      postGain.gain.value = 0.66 * (Number.isFinite(levelMul) && levelMul > 0 ? levelMul : 1); postGain.__ngmRolAmp = 'post';
      const altaGanancia = window.PantallaDeGuitarra?.etapasDeAltaGanancia(ctx, window.state?.autoComposerGenre, makeCurve, claveDePista); srcNode.connect(preGain); preGain.connect(lowcut); lowcut.connect(preLP);
      if (altaGanancia) { preLP.connect(altaGanancia.joroba); altaGanancia.joroba.connect(shaper); shaper.connect(altaGanancia.entrada); altaGanancia.salida.connect(comp); nodes.altaGanancia = altaGanancia.genero; } else { preLP.connect(shaper); shaper.connect(comp); }
      comp.connect(lowShelf); lowShelf.connect(body); body.connect(mid);
      // EL COLOR DEL AMPLI TAMBIÉN CAMBIA POR CANCIÓN (2026-08-15, oído: "todas las
      // canciones suenan igual, muy estable"). `pickGuitarToneForGenre` sortea OCHO campos
      // por canción y hasta hoy al ampli que de verdad suena solo le llegaban DOS:
      // `voiceDrive` y `tightHz`. Los otros —lpCutoff, presAmt, bodyAmt— se quedaban en la
      // cadena global de synths, que las guitarras REALES no atraviesan: es la continuación
      // exacta del bug de los dos amplis ("del tono por canción solo le llegaba drive").
      // Medido en rock: entre canciones el lpCutoff sorteado iba de 3415 a 6451 Hz —un
      // recorrido enorme de brillo— y el cabinet sonaba SIEMPRE al mismo valor fijo.
      // Ahora se aplica, pero como VARIACIÓN RELATIVA alrededor del valor calibrado, no
      // sustituyéndolo: esos rangos se afinaron para el saturador global y meterlos crudos
      // aquí (6451 Hz en una pantalla calibrada a 3500) traería de vuelta el fizz que
      // costó tres pasadas domar. Se marca cada nodo con su rol para poder refrescarlo en
      // caliente sin depender de índices.
      // PANTALLA GRABADA (2026-09-29, ver pantalla-de-guitarra.js): en la familia rock, una 4x12 real
      // hace de pantalla en lugar del lowpass + estante. Los dos nodos se quedan DETRÁS del
      // convolver, neutros (9 kHz, 0 dB), porque el color por canción y la emoción los mueven:
      // así siguen teniendo qué velar o abrir sin hacer ellos de pantalla.
      const pantallaGrabada = (window.PantallaDeGuitarra && typeof window.PantallaDeGuitarra.bufferPara === 'function')
        ? window.PantallaDeGuitarra.bufferPara(ctx, window.PantallaDeGuitarra.claveParaGenero(window.state?.autoComposerGenre))
        : null;
      let convolver = null;
      if (pantallaGrabada) {
        convolver = ctx.createConvolver();
        convolver.normalize = false;
        convolver.buffer = pantallaGrabada;
        cab.frequency.value = Number(window.GUITAR_PANTALLA_LOWPASS) || 9000;
        cab2.gain.value = 0;
        nodes.pantalla = window.PantallaDeGuitarra.claveParaGenero(window.state?.autoComposerGenre);
        vozDelAmpliConPantalla({ lowShelf, body, preLP, cab2 });
      }
      aplicarColorDeCancionAlAmp(cab, cab2, body);
      cab.__ngmRolAmp = 'cab'; cab2.__ngmRolAmp = 'presencia'; body.__ngmRolAmp = 'cuerpo';
      if (convolver) { mid.connect(convolver); convolver.connect(cab); } else { mid.connect(cab); }
      cab.connect(cab2); cab2.connect(postGain);
      postGain.connect(outTarget);
      if (reverbSend) { try { postGain.connect(reverbSend); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); } }
      nodes.push(preGain, lowcut, preLP, shaper, comp, lowShelf, body, mid, cab, cab2, postGain);
      if (convolver) nodes.push(convolver); if (altaGanancia) nodes.push(...altaGanancia.nodos);   // al final: el refresco lee preGain/lowcut/shaper por índice
    } catch (e) {
      try { srcNode.connect(outTarget); } catch (e2) { window.RedDeFallos?.avisar(e2, 'connect'); }
    }
    return nodes;
  }

  // ── AMP COMPARTIDO POR PISTA (2026-08-04) ────────────────────────────────────────
  // El maratón de radio midió que los 6 cortes de audio eran TODOS de bandas (hardrock
  // ×1.03 de margen, escalera a 16 kHz): la rítmica dispara 192-234 rasgueos por ventana
  // y cada voz (más su doblaje) montaba SU cadena de 11 nodos con WaveShaper 4x y
  // compresor — miles de nodos DSP por ventana. Un guitarrista real pasa por UN ampli:
  // aquí igual — una cadena persistente por pista y las voces solo se enchufan a su
  // entrada. Bonus de autenticidad: las cuerdas simultáneas se intermodulan DENTRO del
  // amp (eso ES el power chord); por voz nunca lo hacían.
  //   · El paneo sobrevive (la cadena procesa estéreo por canal; el pan va aguas arriba).
  //   · drive/tight/trim se refrescan en caliente al cambiar género/banco (son de canal,
  //     no de nota — verificado: rhythmCompTrim y objetivoGeneroTrim solo dependen de
  //     pista+banco+género).
  //   · Registro POR CONTEXTO (WeakMap): el render-ahead de radio usa OfflineAudioContext
  //     por trozo; al morir el ctx, sus amps se liberan solos.
  //   · Compensación de suma: N cuerdas a la vez empujan el shaper N veces más fuerte
  //     que la voz sola para la que se calibró el drive; 0.7 ≈ acorde de 2-3 notas sin
  //     recalibrar el carácter. Knob: GUITAR_AMP_SHARED_INPUT.
  // Knob maestro: window.GUITAR_AMP_SHARED = false → vuelve al amp por voz.
  const sharedGuitarAmpsByCtx = new WeakMap();
  function getSharedGuitarVoiceAmp(ctx, claveDePista, drive, outTarget, reverbSend, levelMul) {
    if (!ctx) return null;
    let porClave = sharedGuitarAmpsByCtx.get(ctx);
    if (!porClave) { porClave = new Map(); sharedGuitarAmpsByCtx.set(ctx, porClave); }
    const liteAhora = window.GUITAR_AMP_LITE === true
      || (window.GUITAR_AMP_LITE !== false
        && (window.__NGM_REAL_MOBILE === true || window.AUDIO_ENGINE_LITE === true || window.HONEST_MOBILE_MODE === true));
    const clave = String(claveDePista || 'guitar') + (liteAhora ? ':L' : ':F');
    let amp = porClave.get(clave);
    // LA PANTALLA CAMBIÓ (llegaron los impulsos, o el género pide otra): la cadena se monta una vez
    // por pista, así que sin esto se quedaría con la pantalla —o los biquads— con que nació.
    const pantallaDeseada = (!liteAhora && window.PantallaDeGuitarra
      && window.PantallaDeGuitarra.bufferPara(ctx, window.PantallaDeGuitarra.claveParaGenero(window.state?.autoComposerGenre)))
      ? window.PantallaDeGuitarra.claveParaGenero(window.state?.autoComposerGenre) : undefined;
    const pantallaCambio = amp && ((amp.nodes.pantalla || undefined) !== pantallaDeseada || (amp.nodes.altaGanancia || null) !== (liteAhora ? null : (window.PantallaDeGuitarra?.generoDeAltaGanancia(window.state?.autoComposerGenre, clave) || null)));
    if (amp && (amp.outTarget !== outTarget || pantallaCambio)) {
      // El destino cambió (re-montaje de buses): la cadena vieja apuntaría a un bus
      // huérfano — se desmonta y se reconstruye contra el destino vivo.
      try { amp.input.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      // Lo que oscila dentro del ampli (el LFO del chorus de la pedalera) se PARA además de desconectarse: solo
      // desconectado seguía arrancado para siempre, uno más por reconstrucción (2026-12-09, revisión de fugas).
      for (let i = 0; i < amp.nodes.length; i += 1) {
        const nodo = amp.nodes[i];
        if (nodo && typeof nodo.stop === 'function') { try { nodo.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "ya parado"); } }
        try { nodo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      }
      porClave.delete(clave);
      amp = null;
    }
    const driveSano = Number.isFinite(drive) ? drive : 60;
    const trimSano = (Number.isFinite(levelMul) && levelMul > 0) ? levelMul : 1;
    if (!amp) {
      try {
        const input = ctx.createGain();
        const compSuma = Number(window.GUITAR_AMP_SHARED_INPUT);
        input.gain.value = (Number.isFinite(compSuma) && compSuma > 0) ? compSuma : 0.7;
        const nodes = connectGuitarVoiceAmp(ctx, input, driveSano, outTarget, reverbSend, trimSano, clave);
        amp = { input, nodes, outTarget, drive: driveSano, levelMul: trimSano };
        // La solista de metal lleva pedalera (voz por sección y eco a tempo) detrás del ampli: pedalera-de-la-solista.js.
        window.PedaleraDeLaSolista?.montar(ctx, amp, clave, outTarget);
        // El coro del ampli de transistores en la rítmica limpia (coro-de-maquina.js): en paralelo, tras el ampli.
        window.CoroDeMaquina?.montarTrasElAmpli(ctx, String(claveDePista || '').replace(/^g:/, ''), amp, outTarget);
        porClave.set(clave, amp);
      } catch (e) { return null; }
      return amp;
    }
    // Refresco en caliente (cambio de género/banco/mezcla). Índices de la cadena:
    // [preGain, lowcut, preLP, shaper, …, postGain] tanto en completa como en ligera.
    if (amp.nodes.length >= 4) {
      if (Math.abs(driveSano - amp.drive) > 3) {
        const makeCurve = window.makeDistortionCurve || (window.MasterChain && window.MasterChain.makeDistortionCurve);
        const preampDiv = Number(window.GUITAR_AMP_PREAMP) || 24;
        try {
          amp.nodes[0].gain.value = 1 + driveSano / preampDiv;
          if (makeCurve) amp.nodes[3].curve = makeCurve(driveSano);
          amp.drive = driveSano;
        } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      }
      if (Math.abs(trimSano - amp.levelMul) > 0.01) {
        try {
          // El ÚLTIMO nodo no siempre es el postGain: con IR de pantalla, `convolver` va detrás (sin .gain) y esta
          // línea lanzaba en CADA nota («noop ×343», destapado por RedDeFallos el 10-17): el trim del ampli nunca se
          // refrescaba. Se busca el último GainNode de la cadena.
          const postGainDelAmp = amp.nodes.find((nodo) => nodo && nodo.__ngmRolAmp === 'post') || amp.nodes.slice().reverse().find((nodo) => nodo && nodo.gain);
          if (postGainDelAmp) postGainDelAmp.gain.value = 0.66 * trimSano;
          amp.levelMul = trimSano;
        } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      }
      const tightDeCancion = Number(window.state && window.state.autoComposerAmpTone && window.state.autoComposerAmpTone.tightHz);
      if (Number.isFinite(tightDeCancion)) {
        const tightFloor = Number(window.GUITAR_TIGHT_FLOOR) || 0;
        try { amp.nodes[1].frequency.value = Math.max(tightDeCancion, tightFloor); } catch (e) { window.RedDeFallos?.avisar(e, 'max'); }
      }
      // COLOR POR CANCIÓN también en el amp COMPARTIDO. La cadena se construye una vez por
      // pista y vive toda la sesión, así que sin este refresco el cabinet se quedaría con
      // el color de la primera canción para siempre — que es justo la monotonía que se
      // quiere quitar. Los nodos se localizan por su rol y no por índice: la cadena tiene
      // dos formas (completa y ligera) y contarlos era pedir un bug.
      const nodoCab = amp.nodes.find((n) => n && n.__ngmRolAmp === 'cab');
      const nodoPresencia = amp.nodes.find((n) => n && n.__ngmRolAmp === 'presencia');
      const nodoCuerpo = amp.nodes.find((n) => n && n.__ngmRolAmp === 'cuerpo');
      if (nodoCab || nodoPresencia || nodoCuerpo) aplicarColorDeCancionAlAmp(nodoCab, nodoPresencia, nodoCuerpo);
    }
    window.PedaleraDeLaSolista?.ajustar(amp);
    return amp;
  }

  // LOS AMPLIS VIVOS, PARA LA EMOCIÓN (2026-09-25). Las guitarras no tienen canal melódico: salen
  // del ampli compartido directas a la suma. Así que emotion-sound, que busca canales, no las
  // encontraba, y en rock o metal el teclado se velaba con la tristeza mientras la guitarra seguía
  // igual de brillante. En vez de colarles un canal (que les metería el corte de graves del
  // acompañamiento en la rítmica, y el gate), se entrega el TONO del propio ampli: la pantalla y el
  // estante de presencia, que es lo que un guitarrista toca cuando la canción se pone triste.
  function amplisDeGuitarraActivos() {
    const porClave = window.audioCtx && sharedGuitarAmpsByCtx.get(window.audioCtx);
    if (!porClave) return [];
    const amplis = [];
    porClave.forEach((amp, clave) => {
      const pantalla = amp.nodes.find((nodo) => nodo && (nodo.__ngmRolAmp === 'cab' || nodo.__ngmRolAmp === 'cab-ligero'));
      const presencia = amp.nodes.find((nodo) => nodo && nodo.__ngmRolAmp === 'presencia');
      // `post`: la ganancia de salida del ampli, para que el timón mueva el NIVEL de la guitarra (11-05).
      const post = amp.nodes.find((nodo) => nodo && nodo.__ngmRolAmp === 'post');
      amplis.push({ pista: String(clave).replace(/:[LF]$/, ''), pantalla: pantalla || null, presencia: presencia || null, post: post || null });
    });
    return amplis;
  }
  canalesMelodicosActivos.amplisDeGuitarra = amplisDeGuitarraActivos;

  // Resolución de banco/preset cuando la voz pide un instrumento explícito
  // (extraído del monstruo, lote B1 2026-07-09). Devuelve { abortar: true } si
  // el banco aún no está listo (la voz se cancela y el llamador decrementa el
  // pool), o { selectedPreset, selectedBank } resueltos. Sin nodos de audio:
  // solo cálculo de parámetros + peticiones de precarga.
  function resolverBancoYPresetSolicitado(contexto) {
    const { requestedInstrumentId, requestedTrackId, loadedBank, articulation } = contexto;
    let selectedPreset = contexto.selectedPreset;
    let selectedBank = contexto.selectedBank;
    const resolvedRealPreset = resolveRealInstrumentPresetKeyStrict(requestedInstrumentId);
    if (resolvedRealPreset && Object.prototype.hasOwnProperty.call(REAL_INSTRUMENT_PLAY_PRESETS, resolvedRealPreset)) {
      selectedBank = normalizeRealSamplerBankKey(resolvedRealPreset);
      // NUEVO: Verificar si el banco está en el caché O es el banco principal
      const isCached = typeof isBankCached === "function" && isBankCached(selectedBank);
      const isMainBank = instrumentSampleBuffer && loadedBank === selectedBank;
      const isNonMelodicReq = /(bass|sub|808|drum|kick|snare|hat|hihat|perc|clap|tom|conga|bongo|cymbal|ride|crash)/
        .test((requestedInstrumentId + ' ' + requestedTrackId).toLowerCase());
      if (isMainBank || isCached) {
        selectedPreset = "mic-sample";
      } else if (state.autoComposerEnabled && instrumentSampleBuffer && loadedBank !== "none" && !isNonMelodicReq) {
        // Si se pide un banco real concreto (sax/trumpet/rhodes...), NO lo sustituyas
        // por el banco global cargado. Eso mataba el sonido real del saxo/trompeta en
        // jazz: la pista pedía sax, pero sonaba rhodes/trumpet/lo-que-estuviera-cargado.
        // Pedimos precarga cache-only y saltamos esta nota hasta que el banco real esté.
        requestSpecificRealBankPreload(selectedBank);
        // SUSTITUIR, NO CALLAR (2026-08-06, oído: "el cambio en caliente suena mal un
        // rato"). Medido con línea de tiempo: en techno→salsa los 3 primeros segundos
        // eran CERO samples y 23 notas abortadas — y eso en localhost; en el hosting
        // real la descarga de bancos tarda 10-50× más, así que el "rato" del usuario
        // son MINUTOS de banda mutilada. El aborto protegía el timbre (no sonar con el
        // banco global equivocado, el bug del saxo de jazz), pero la cura correcta no
        // es el silencio: getSamplerBankFallbackPreset da un synth APROXIMADO y
        // consciente del género (trumpet→lead, guitar-spanish→su synth, cello→cello),
        // que suena mientras la precarga —ya pedida arriba— trae el banco real. Antes
        // solo 7 géneros "atmosféricos" tenían este trato; ahora todos.
        if (window.__traceVoices) {
            window.__voiceTrace = window.__voiceTrace || [];
            if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'FALLBACK-SYNTH', reason: 'real-bank-pending-sustituido', track: requestedTrackId, banco: selectedBank });
          }
          selectedPreset = getSamplerBankFallbackPreset(selectedBank, state.autoComposerGenre) || "pad";
          selectedBank = "none";
      } else {
        // EL BAJO PEDÍA UN BANCO REAL Y NADIE LO CARGABA NUNCA (2026-08-03). Medido en la
        // traza de voces: 291 disparos con `pedía bass-electric` sonando `synth:sub` —
        // metal 68 % de sus voces, punk 34 %, pop 37 %, synthwave 35 %, jungle 15 %. Un
        // bajo de púa y trastes convertido en sinusoide es la mitad del "suena fatal" de
        // las bandas (el bajo galopante del heavy no es un sub).
        //
        // La rama de arriba pide la precarga y espera, pero se salta lo NO melódico
        // (`isNonMelodicReq`) — y ahí dentro va `bass` junto a kick/snare/hat. Para la
        // percusión es correcto: no hay banco real que esperar. Para el bajo no: tiene
        // bancos reales (bass-electric, upright-bass) y quedaba atrapado aquí, en un
        // fallback que NUNCA pedía la carga. Sin nadie que la pidiera, el banco podía no
        // llegar en toda la canción y el sub era permanente.
        //
        // No se aborta la nota —un grave que falta se oye MUCHO peor que un grave
        // sustituido, y esa red anti-silencio es deliberada—: se suena el sinte AHORA y
        // se pide el banco para que las siguientes notas entren ya con el instrumento
        // real. La precarga es cache-only e idempotente.
        if (selectedBank && selectedBank !== "none" && typeof requestSpecificRealBankPreload === "function") {
          try { requestSpecificRealBankPreload(selectedBank); } catch (_e) { window.RedDeFallos?.avisar(_e, 'requestSpecificRealBankPreload'); }
        }
        // POR QUÉ cayó al sinte teniendo banco: las tres condiciones que se acaban de
        // evaluar, tal cual estaban EN EL INSTANTE del disparo. Un `isCached:false` aquí
        // con el banco cacheado al final de la canción significa evicción del LRU
        // (MAX_CACHED_INSTRUMENT_BANKS), que es un fallo distinto de "no se precargó".
        if (window.__traceVoices) {
          window.__voiceTrace = window.__voiceTrace || [];
          if (window.__voiceTrace.length < 240) {
            window.__voiceTrace.push({
              ruta: 'FALLBACK-SYNTH', track: requestedTrackId, instr: requestedInstrumentId,
              banco: selectedBank, isCached, isMainBank, loadedBank,
              autoDj: Boolean(state.autoComposerEnabled), bufferGlobal: Boolean(instrumentSampleBuffer),
              noMelodico: isNonMelodicReq,
            });
          }
        }
        selectedPreset = getSamplerBankFallbackPreset(selectedBank, state.autoComposerGenre) || "lead";
      }
    } else {
      const loweredInstrument = requestedInstrumentId.toLowerCase();
  
      // NUEVO: Verificar si hay un banco cacheado para este instrumento específico
      const normalizedBankForInstrument = normalizeRealSamplerBankKey(loweredInstrument);
      const instrumentBankCached = normalizedBankForInstrument !== "none"
        && typeof isBankCached === "function"
        && isBankCached(normalizedBankForInstrument);
  
      // FIX: Si hay un banco real cargado que coincide con el tipo de instrumento solicitado, usarlo
      // Incluye match exacto (rhodes→rhodes) y matches por familia de instrumentos
      const instrumentTypeMatches = (loadedBank !== "none" && instrumentSampleBuffer) && (
        // Match EXACTO: instrumento solicitado coincide con banco cargado
        (loweredInstrument === loadedBank.toLowerCase()) ||
        // Match por familias de instrumentos
        (/(guitar|nylon|acoustic|gtr)/.test(loweredInstrument) && /(guitar)/.test(loadedBank)) ||
        (/(bass|bajo)/.test(loweredInstrument) && /(bass)/.test(loadedBank)) ||
        (/(violin|string|cuerda)/.test(loweredInstrument) && /(violin|cello)/.test(loadedBank)) ||
        (/(cello)/.test(loweredInstrument) && /(cello)/.test(loadedBank)) ||
        (/(trumpet|brass|viento)/.test(loweredInstrument) && /(trumpet)/.test(loadedBank)) ||
        (/(accordion|acordeon)/.test(loweredInstrument) && /(accordion)/.test(loadedBank)) ||
        (/(rhodes|piano|keys|wurlitzer|ep|keyboard)/.test(loweredInstrument) && /(rhodes)/.test(loadedBank))
      );
      // FIX: Solo instrumentos MUY genéricos (lead, pad, synth) pueden usar cualquier banco
      // Instrumentos específicos (rhodes, piano, etc.) deben esperar a que se cargue su banco
      const isVeryGenericInstrument = /^(lead|pad|synth|pluck|bell|organ|supersaw)$/.test(loweredInstrument);
      // FIX "todo suena a synth menos arabic": el LEAD melódico de cada género va en una
      // pista (guitar_lead/keys/brass) con un instrumento asignado (trumpet, rhodes...)
      // que NO es el banco global cargado. Si su banco se expulsa de la caché (rota de
      // género, caché con tope) → caía a un preset SYNTH. Arabic NO sufría esto porque su
      // lead (oud/ney) ES el banco cargado (ruta directa). Solución: para CUALQUIER lead
      // melódico del AutoDJ, si su banco no está disponible pero hay un banco real
      // melódico CARGADO, usar ÉSE (sample real) en vez del synth — igual que arabic.
      // Excluye bass/percusión (tienen su propia ruta y no deben usar un banco melódico).
      const trackAndInst = (loweredInstrument + ' ' + requestedTrackId);
      const isNonMelodic = /(bass|sub|808|drum|kick|snare|hat|hihat|perc|clap|tom|conga|bongo|cymbal|ride|crash)/.test(trackAndInst);
      // GÉNEROS ELECTRÓNICOS: su identidad ES el synth (memoria iselectronicgenre) —
      // un genérico jamás debe robar el banco real cargado. Medido en acid: el slot
      // traía bass-electric y arp/pad/stab ("lead"/"pad" genéricos) sonaban ENTEROS
      // con samples de bajo eléctrico ("bajo de cuerda tiñendo el género").
      const generoElectronicoActivo = state.autoComposerEnabled
        && typeof window.isElectronicGenre === "function"
        && window.isElectronicGenre(state.autoComposerGenre);
      // Y en CUALQUIER género: un genérico melódico no debe robar un banco de BAJO
      // (el préstamo tenía sentido entre bancos melódicos, no cruzando de registro).
      const loadedBankEsBajo = /(bass|sub|808)/.test(String(loadedBank || ""));
      // …Y SOBRE TODO: LO DECLARADO NO ES GENÉRICO (2026-08-05). Esta rama nació para un
      // caso legítimo (un lead melódico cuyo banco no está cargado suena mejor con otro
      // banco REAL que con un synth pelado), pero no distinguía "genérico porque nadie
      // eligió nada" de "genérico ELEGIDO a propósito". `organ`, `pluck`, `bell` y
      // `supersaw` son presets de synth perfectamente legítimos que muchos géneros
      // declaran EN SU MAPA — y aquí se los tragaba el banco global cargado. Cazado en
      // asiandub: el skank declarado con órgano sonaba con NEY (87 muestras medidas), y
      // el escudo que lo habría evitado (ser género electrónico) no cubre a la familia
      // dub/étnica. Si el mapa del género pide EXACTAMENTE este instrumento para ESTA
      // pista, es una decisión: se respeta.
      // fuerza el comportamiento anterior.
      // Hay DOS declarantes legítimos, no uno (2026-08-06, barrido: 38 combos expuestos):
      // el mapa fijo (getGenreTrackInstrument) y el SORTEO POR CANCIÓN de accomp-reroll
      // (GENRE_ACCOMP_PALETTE). El skank de reggae/ska con órgano viene del pool, no del
      // mapa — con solo el primer escudo, un banco real global cargado (la trompeta de la
      // sección) se lo tragaba: el mismo bug del ney de asiandub por la segunda puerta.
      // Si el pool de ESTA pista incluye este instrumento, también es decisión curada.
      let instrumentoDeclaradoPorElGenero = false;
      if (isVeryGenericInstrument && state.autoComposerEnabled) {
        try {
          const declarado = (typeof window.getGenreTrackInstrument === "function")
            ? String(window.getGenreTrackInstrument(state.autoComposerGenre, requestedTrackId) || "").toLowerCase() : "";
          instrumentoDeclaradoPorElGenero = Boolean(declarado) && declarado === loweredInstrument;
          if (!instrumentoDeclaradoPorElGenero && window.GENRE_ACCOMP_PALETTE) {
            const poolDePista = (window.GENRE_ACCOMP_PALETTE[String(state.autoComposerGenre || "").toLowerCase()] || {})[requestedTrackId];
            instrumentoDeclaradoPorElGenero = Array.isArray(poolDePista)
              && poolDePista.some((preset) => String(preset || "").toLowerCase() === loweredInstrument);
          }
        } catch (e) { instrumentoDeclaradoPorElGenero = false; }
      }
      const shouldUseLoadedBankForGeneric = isVeryGenericInstrument
        && !instrumentoDeclaradoPorElGenero
        && !generoElectronicoActivo
        && !loadedBankEsBajo
        && loadedBank !== "none"
        && instrumentSampleBuffer
        && state.autoComposerEnabled;
  
      // NUEVO: Prioridad 1 - Usar banco del caché si está disponible para este instrumento
      if (instrumentBankCached) {
        selectedBank = normalizedBankForInstrument;
        selectedPreset = "mic-sample";
      } else if (instrumentTypeMatches) {
        // Match exacto o por familia: usar el banco cargado
        selectedBank = loadedBank;
        selectedPreset = "mic-sample";
      } else if (shouldUseLoadedBankForGeneric) {
        // Instrumento genérico con AutoDJ: usar cualquier banco cargado
        selectedBank = loadedBank;
        selectedPreset = "mic-sample";
      } else if (
        // GATE DE ENTRADA EN TRANSICIÓN: un instrumento específico cuyo banco real
        // existe pero AÚN no está cargado NO debe entrar con el synth genérico
        // ("entran sin adaptarse al género y saturan"): pedimos la precarga y
        // saltamos la nota hasta que el banco esté — mismo patrón que la rama de
        // preset real de arriba. Acotado a la VENTANA de transición de género para
        // no dejar mudo el instrumento si su banco nunca llega (red anti-silencio:
        // pasada la transición, vuelve a permitirse el fallback synth).
        // MODO MÓVIL HONESTO — HÍBRIDO: en electrónicos el banco real está bloqueado, así que
        // NO entramos en esta rama de espera (abortaría la nota = mute); caemos a synth (287/294).
        // En bandas/acústicos el banco SÍ carga → dejamos que la espera de transición funcione.
        !(typeof window.honestModeBlocksRealSamples === "function" && window.honestModeBlocksRealSamples())
        && state.autoComposerEnabled
        && !isNonMelodic
        && normalizedBankForInstrument !== "none"
        && typeof INSTRUMENT_REAL_SAMPLER_BANKS !== "undefined"
        && INSTRUMENT_REAL_SAMPLER_BANKS[normalizedBankForInstrument]
        && window.GenreTransition
        && typeof window.GenreTransition.isInProgress === "function"
        && window.GenreTransition.isInProgress()
      ) {
        if (typeof requestSpecificRealBankPreload === "function") {
          requestSpecificRealBankPreload(normalizedBankForInstrument);
        }
        // SUSTITUIR, NO CALLAR — mismo criterio que la rama de real-bank-pending (ver
        // el comentario largo allí): synth aproximado del mapeador mientras el banco
        // baja, para todos los géneros. Mismo
        if (window.__traceVoices) {
            window.__voiceTrace = window.__voiceTrace || [];
            if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'FALLBACK-SYNTH', reason: 'transition-bank-pending-sustituido', track: requestedTrackId, banco: normalizedBankForInstrument });
          }
          selectedPreset = getSamplerBankFallbackPreset(normalizedBankForInstrument, state.autoComposerGenre) || "pad";
          selectedBank = "none";
      } else if (
        // BANCO REAL CONFIGURADO PERO AÚN NO CACHEADO, fuera de transición: sin esta
        // rama caía al synth genérico con selectedBank='none' → el guard de precarga
        // perezosa (que solo mira activeRealBank!=='none') NUNCA pedía el banco →
        // isBankCached jamás pasaba a true → CANCIONES ENTERAS sin el timbre real.
        // Cazado con la gaita lead celta ("no parecía cambiar la melodía": sonaba un
        // synth 'lead' plano en vez del chanter). Marcamos el banco pedido y dejamos
        // que bankPedidoNoDisponible haga synth-esta-nota + precarga (patrón documentado).
        // La exclusión de bass/perc NO aplica cuando el instrumento NOMBRA un banco
        // real EXPLÍCITO (metal-perc en industrial, upright-bass…): el perc metálico
        // caía a 'lead' melódico para siempre y "el bass cae a fallback" en varios
        // géneros — el nombre genérico 'bass' (no es clave de banco) sigue excluido.
        // MODO MÓVIL HONESTO — HÍBRIDO: en electrónicos (banco bloqueado) saltamos esta rama
        // para caer a synth curado (287/294) en vez de quedar en 'mic-sample' → synth plano.
        // En bandas/acústicos el banco carga → dejamos la rama de banco real normal.
        !(typeof window.honestModeBlocksRealSamples === "function" && window.honestModeBlocksRealSamples())
        && (!isNonMelodic
          || (typeof INSTRUMENT_REAL_SAMPLER_BANKS !== "undefined" && Boolean(INSTRUMENT_REAL_SAMPLER_BANKS[loweredInstrument])))
        && normalizedBankForInstrument !== "none"
        && typeof INSTRUMENT_REAL_SAMPLER_BANKS !== "undefined"
        && INSTRUMENT_REAL_SAMPLER_BANKS[normalizedBankForInstrument]
      ) {
        selectedBank = normalizedBankForInstrument;
        selectedPreset = "mic-sample";
      } else if (VALID_INSTRUMENT_PRESETS.includes(loweredInstrument)) {
        // El instrumento ES un preset synth válido (industrial-stab, industrial-drone,
        // electro-arp, acid, reese...): usar SU preset, no el fallback 'lead'. Sin esto,
        // industrial-stab caía a 'lead' (amp 0.85 vs su 0.38 = +7 dB, y timbre genérico)
        // → el stab "tapaba" en hardtechno/industrial (verificado y medido en vivo).
        selectedPreset = loweredInstrument;
        selectedBank = "none";
      } else {
        // Instrumento específico (rhodes, cello, etc.) sin banco disponible: el
        // preset synth lo decide el RESOLVER CENTRAL (lote 3 del norte,
        // docs/historico/planes-cumplidos/RESOLVER-INSTRUMENTOS.md): override → heurística por familia →
        // 'lead' con aviso-una-vez. La cascada que vivía aquí era la copia
        // espejo y se retiró — una sola autoridad para el mismo fallback.
        selectedPreset = typeof window.resolveInstrumentId === "function"
          ? window.resolveInstrumentId(loweredInstrument, { trackId: requestedTrackId }).synthPreset
          : "lead";
        selectedBank = "none";
      }
    }
    return { selectedPreset, selectedBank };
  }

  // RUTA SAMPLE completa (extraída del monstruo, lote B2 2026-07-09): construye
  // la voz de sample real — zona/capa del banco, rate/glide/maqam, envolvente y
  // makeups por timbre, cadenas espectrales (brass/bass/trumpet/sax), amp de
  // guitarra, double-track, schedule y limpieza en onended (decrementa el pool).
  // TERMINAL: el llamador hace return tras invocarla (el bloque original siempre
  // retornaba). Muta solo copias locales; el estado global que toca (pool de
  // voces, trazas) es el mismo de antes.
  /**
   * ¿Estamos dentro de un render OFFLINE (modo Radio / export de stems)?
   * ==========================================================================
   * Importa muchísimo, porque en un render TODAS las notas del trozo se programan de
   * golpe — en decenas de milisegundos de reloj de pared — y el render las procesa
   * después, despacio. Tres mecanismos pensados para el directo se vuelven en contra:
   *
   *  · EL POOL DE VOCES. Cada nota incrementa activeInstrumentVoiceCount al programarse
   *    y solo lo suelta en su `onended`, que no llega hasta que el render alcanza ese
   *    instante. Así que el contador sube sin bajar nunca, se pasa del límite y a partir
   *    de ahí las notas se DESCARTAN de entrada, sin crear un solo nodo: no es que se
   *    corten, es que no llegan a existir. Es el "en radio se cortan las melodías sin
   *    llegar a sonar" (y el "los sintes se cortan a las 8 notas" de techhouse).
   *  · EL GOVERNOR DE CARGA. Con el contador inflado cree que el hilo de audio se ahoga
   *    y degrada el timbre de TODAS las voces del trozo — fuera el abanico supersaw,
   *    fuera el LFO de drift. En un render no hay hilo de audio que proteger: el "suena
   *    pobre/flojo en radio" venía en parte de aquí.
   *  · EL SAFETY-TIMER. Armado en reloj de PARED a endAt+3 s. Si el render va por
   *    debajo de ~0.85× de tiempo real, dispara ANTES de que el render llegue a esa
   *    nota y la desconecta antes de sonar. La percusión sintética ya se curó de esto
   *    (r-2026-07-17); las voces melódicas se quedaron fuera.
   *
   * Nada de eso hace falta offline: `onended` sí dispara al paso del render y el
   * contexto entero se descarta al terminar, así que no hay fuga que proteger. Criterio
   * por CONTEXTO y no por bandera de sesión, igual que en trigger-kick: durante el
   * render window.audioCtx APUNTA al OfflineAudioContext.
   */
  function esRenderOffline(contexto) {
    const ctx = contexto || (typeof audioCtx !== 'undefined' ? audioCtx : null);
    return !!ctx && typeof ctx.startRendering === 'function';
  }
  /** FASE POR NOTA: la sección de cuerda o metal que dobla la voz (y su octava si cabe). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function seccionQueDoblaLaVoz({ haceSeccionMetal, haceSeccionCuerda, options, enMovilParaSeccion, isSupportPadVoice, midi, time, duration, velocity }) {
    if ((haceSeccionMetal || haceSeccionCuerda) && !options._sectionVoice && !enMovilParaSeccion && !isSupportPadVoice) {
      const vocesExtraSeccion = Number.isFinite(Number(window.BRASS_SECTION_VOICES))
        ? Math.max(1, Math.min(2, Number(window.BRASS_SECTION_VOICES))) : 2;
      // Octava SOLO en metales (doblaje de trombón); las cuerdas van unísono I/II. Guarda anti-barro:
      // si la octava caería <= MIDI 45 (cerca del bajo), esa voz se queda al unísono.
      const semitonoOctavaSeccion = haceSeccionCuerda ? 0
        : (Number.isFinite(Number(window.BRASS_SECTION_OCTAVE)) ? Number(window.BRASS_SECTION_OCTAVE) : -12);
      // ANCHO DEL UNÍSONO — 15 CENTS ERA DESAFINAR, NO ENGORDAR (2026-07-28).
      //
      // El detune se sortea por voz Y POR NOTA: con ±15, dos voces pueden caer en +15 y
      // −15, o sea TREINTA cents de separación, casi un tercio de semitono. Una sección de
      // cuerda real afina mucho mejor que eso —la dispersión de un unísono son 5-10 cents,
      // y además ESTABLE, no cambiando en cada nota—. Lo que se oía era batido: el mismo
      // efecto que el acordeón de balcánica cuando dos capas iban a 1.25 semitonos.
      //
      // Se diagnosticó como exceso de agudos ("los agudos del violín gritan, pitan los
      // oídos") y se curó cerrando el brillo, que es la tirita sobre el síntoma
      // equivocado: un unísono desafinado hace daño al oído aunque sea oscuro, y encima
      // deja la clásica sin aire (medido: energía solo hasta 6.5 kHz).
      // Knob: window.SECTION_DETUNE_CENTS para tocarlo sin recompilar.
      const anchoDetunePorKnob = Number(window.SECTION_DETUNE_CENTS);
      const anchoDetuneSeccion = Number.isFinite(anchoDetunePorKnob)
        ? Math.max(0, Math.min(30, anchoDetunePorKnob))
        : (haceSeccionCuerda ? 7 : 9);
      // REPARTO ESTÉREO (07-24, "siguiente escalón"): las voces extra salían apiladas en el centro
      // (mismo trackPan) → un blob mono que se suma en fase, no una sección EN UN ESCENARIO. Las
      // repartimos por el panorama (atriles a izquierda/derecha del lead, que se queda al centro).
      // La voz de octava/grave se acerca al centro (los graves, mono, para no descuadrar el low-end).
      // Knob: window.SECTION_STEREO_SPREAD (0..0.8, def 0.35; 0 = apilado mono como antes).
      const anchoEstereoSeccion = Number.isFinite(Number(window.SECTION_STEREO_SPREAD))
        ? Math.max(0, Math.min(0.8, Number(window.SECTION_STEREO_SPREAD))) : 0.35;
      // LA GUARDA ANTI-BARRO DEJABA TRES VOCES EN LA MISMA NOTA (2026-09-14, el usuario: "el ska
      // suena a funeral"; su quienSono: trombone_55_ff, trombone_55_ff y trombone_55_ff, tres
      // disparos idénticos en el mismo instante). Cuando la octava caía en la zona del bajo
      // (≤ MIDI 45) esa voz se quedaba al unísono "por si acaso" — pero entonces la sección ya
      // no son tres músicos, es la misma nota exacta tres veces, +9 dB de masa sin una sola
      // altura nueva. Es exactamente lo que se diagnosticó en fusión: "tres violines en la
      // MISMA nota exacta y a triple volumen". En un trombón de ska pasa a todas horas, porque
      // vive en 49-61 y la octava abajo cae siempre contra el bajo.
      // Si la octava no cabe, la voz simplemente NO SUENA: dos voces son una sección; tres al
      // unísono son un apelmazamiento.
      const octavaCabeEnLaSeccion = semitonoOctavaSeccion === 0 || (midi + semitonoOctavaSeccion) >= 45;
      for (let numeroVoz = 1; numeroVoz <= vocesExtraSeccion; numeroVoz += 1) {
        const seriaLaVozDeOctava = vocesExtraSeccion >= 2 && numeroVoz === vocesExtraSeccion && semitonoOctavaSeccion !== 0;
        if (seriaLaVozDeOctava && !octavaCabeEnLaSeccion) continue;
        const esVozDeOctava = seriaLaVozDeOctava && octavaCabeEnLaSeccion;
        const midiVoz = esVozDeOctava ? midi + semitonoOctavaSeccion : midi;
        const desfaseAtaqueSeg = 0.004 + AzarDeAudio.tirar() * 0.007;      // 4-11 ms: nadie ataca EXACTO a la vez
        // La voz de octava más discreta (peso, no protagonismo); las de unísono por debajo del lead.
        const trimGananciaVoz = esVozDeOctava ? 0.44 : (0.62 - (numeroVoz - 1) * 0.12);
        const detuneSeccionCents = (AzarDeAudio.tirar() * 2 - 1) * anchoDetuneSeccion;
        // Posición en el escenario: con 2 voces, una a −ancho y otra a +ancho (simétrico); con 1,
        // a un lado. La voz de octava/grave se arrima al centro (×0.5) para no desequilibrar los graves.
        const posicionEstereo = vocesExtraSeccion === 1
          ? anchoEstereoSeccion
          : (-anchoEstereoSeccion + (numeroVoz - 1) * (2 * anchoEstereoSeccion / (vocesExtraSeccion - 1)));
        const panSeccion = (esVozDeOctava ? 0.5 : 1) * posicionEstereo;
        const opcionesVozSeccion = Object.assign({}, options, {
          _sectionVoice: true,
          _sectionDetuneCents: detuneSeccionCents,
          _sectionPan: panSeccion,
        });
        triggerInstrumentOneShotAt(midiVoz, time + desfaseAtaqueSeg, duration, velocity * trimGananciaVoz, opcionesVozSeccion);
      }
    }
  }
  /** FASE POR NOTA: elegir la capa de velocidad y la zona del banco (muestra, raíz, límites de zona, bucle y trim). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function elegirCapaYZonaDeLaMuestra(entrada) {
    let { pickedLayerName, trimDeMuestra, sampleBuffer, zoneMin, zoneMax, zonePlayStartSec, zonePlayEndSec, zoneLoopStartSec, zoneLoopEndSec, rootMidi } = entrada;
    let centsDeLaMuestra = 0, brilloDeLaMuestra = 0, centsDeAtaqueDeLaMuestra = null;
    let otraToma = null, sueltasDeLaZona = null;
    const { effectiveSampleMap, options, velocity, isJazzTrumpetSample, activeRealBank, bancoDeLaZona, hasCachedBank, loadedBank, targetMidi, dadoDeRiff } = entrada;
    if (effectiveSampleMap.length) {
      // NUEVO: Usar pickNearestSampleZoneFromBank si está cacheado, sino usar la función original
      // Pasar velocity para seleccionar el layer de velocity correcto.
      // TIMBRE ≠ VOLUMEN: la capa (pp/mf/ff) se elige con options.layerVelocity — la velocity de
      // ARTICULACIÓN, sin el arco de loudness macro (song-shape + energía de fase) — para que el
      // lead no caiga a la muestra 'pp' (soplada/nasal = "fantasmal/cua cua") solo porque el arreglo
      // baja el volumen en intro/break. El nivel de salida sigue usando `velocity` (con arco).
      let layerVel = Number.isFinite(options.layerVelocity) ? options.layerVelocity : velocity;
      // La trompeta de jazz capa 'velocity' a mf a propósito (línea ~404) para evitar la 'bocina'
      // ff nasal. El desacople elegía la capa con layerVelocity (sin ese tope) → la ff nasal volvía.
      // Respetar el techo también en la ELECCIÓN de capa aquí (el gain ya lo respeta vía 'velocity').
      if (isJazzTrumpetSample) layerVel = Math.min(layerVel, velocity);
      // EL VIOLÍN TOCA CON LA TOMA SUAVE (2026-11-14; antes «en mf», 2026-09-11: el usuario en celta, «el violín es a
      // veces cálido y este nuestro nunca»). Medido con los dos jurados entrenados sobre cada toma de Iowa en crudo, la
      // pp es la que suena a violinista (v0 +5,8 de media, v1 +4,0, v2 +3,1), y en la frase del banco, con el banco
      // ENTERO cargado, la capa p mejora los cuatro jurados en celta y clásica (celta: detectores −4,8/−5,1 → −4,0/−4,9,
      // bandas Medley 2,11 → 1,94, producción 6,30 → 5,60; country igual salvo Medley +0,1). La capa ya no sigue a la
      // fuerza: el volumen sí (velocity), y la toma suave que hace de mf lleva +2 dB (lo que suena por debajo de la mf
      // medido: −2,0 / −1,7 / −2,2 dB), para no mover la mezcla.
      const TOPE_DE_CAPA_DEL_VIOLIN = 0.32;
      const violinConTomaSuave = /^violin$/.test(String(activeRealBank || "")) && layerVel > TOPE_DE_CAPA_DEL_VIOLIN;
      if (violinConTomaSuave) layerVel = TOPE_DE_CAPA_DEL_VIOLIN;
      const zoneDeOtroBanco = bancoDeLaZona !== activeRealBank || (hasCachedBank && activeRealBank !== loadedBank);
      const zone = (zoneDeOtroBanco && typeof pickNearestSampleZoneFromBank === "function")
        ? pickNearestSampleZoneFromBank(targetMidi, bancoDeLaZona, layerVel)
        : pickNearestInstrumentSampleZone(targetMidi, layerVel);
      if (zone) {
        const zoneLayers = Array.isArray(zone.layers) && zone.layers.length
          ? zone.layers
          : [{ buffer: zone.buffer, playStartSec: zone.playStartSec, playEndSec: zone.playEndSec }];
        // Clave COMPUESTA banco:nota (antes solo midiMin): el cursor de round-robin de
        // variantes/capas es global, así que dos bancos cacheados con zonas del mismo
        // midiMin compartían contador → la rotación de variantes de un banco se veía
        // afectada por las notas de otro.
        const zoneCursorKey = (bancoDeLaZona || "active") + ":" + (Number.isFinite(zone.midiMin) ? zone.midiMin : zone.midi);
        const cursor = instrumentSampleZoneCursor.get(zoneCursorKey) || 0;
        // Riff grabado: la MISMA capa para la misma nota-posición en cada vuelta
        // (y sin avanzar el cursor global: el riff no gasta el round-robin de otros).
        const pickedLayer = dadoDeRiff
          ? (zoneLayers[Math.floor(dadoDeRiff(1) * zoneLayers.length) % zoneLayers.length] || zoneLayers[0] || null)
          : (zoneLayers[cursor % zoneLayers.length] || zoneLayers[0] || null);
        if (!dadoDeRiff) instrumentSampleZoneCursor.set(zoneCursorKey, cursor + 1);
        pickedLayerName = String(pickedLayer?.name || zone.name || "");
        trimDeMuestra = Number.isFinite(pickedLayer?.gainMul)
          ? pickedLayer.gainMul
          : (Number.isFinite(zone.gainMul) ? zone.gainMul : 1);
        if (violinConTomaSuave) trimDeMuestra *= 1.26;   // +2 dB: la toma suave haciendo de mf (ver arriba)
        centsDeLaMuestra = Number.isFinite(pickedLayer?.centsDeAfinacion)
          ? pickedLayer.centsDeAfinacion
          : (Number.isFinite(zone.centsDeAfinacion) ? zone.centsDeAfinacion : 0);
        centsDeAtaqueDeLaMuestra = Number.isFinite(pickedLayer?.centsDeAtaque) ? pickedLayer.centsDeAtaque : (Number.isFinite(zone.centsDeAtaque) ? zone.centsDeAtaque : null);
        brilloDeLaMuestra = Number.isFinite(pickedLayer?.brilloDb) ? pickedLayer.brilloDb : (Number(zone.brilloDb) || 0);
        sampleBuffer = pickedLayer?.buffer || zone.buffer || sampleBuffer;
        otraToma = otraTomaDeLaZona(zoneLayers, cursor, pickedLayer);
        sueltasDeLaZona = Array.isArray(zone.releaseBuffers) && zone.releaseBuffers.length ? zone.releaseBuffers : null;
        zoneMin = Number.isFinite(zone.midiMin) ? zone.midiMin : (Number(zone.midi) || rootMidi);
        zoneMax = Number.isFinite(zone.midiMax) ? zone.midiMax : (Number(zone.midi) || rootMidi);
        zonePlayStartSec = Number.isFinite(pickedLayer?.playStartSec)
          ? pickedLayer.playStartSec
          : (Number.isFinite(zone.playStartSec) ? zone.playStartSec : 0);
        zonePlayEndSec = Number.isFinite(pickedLayer?.playEndSec)
          ? pickedLayer.playEndSec
          : (Number.isFinite(zone.playEndSec) ? zone.playEndSec : (sampleBuffer.duration || 0));
        zoneLoopStartSec = Number.isFinite(pickedLayer?.loopStartSec) ? pickedLayer.loopStartSec : (Number.isFinite(zone.loopStartSec) ? zone.loopStartSec : NaN);
        zoneLoopEndSec = Number.isFinite(pickedLayer?.loopEndSec) ? pickedLayer.loopEndSec : (Number.isFinite(zone.loopEndSec) ? zone.loopEndSec : NaN);
        // FIX: rootMidi debe ser el pitch NATIVO del sample seleccionado (zone.midi),
        // no el clamp del targetMidi. Si se usa targetMidi, semitones=0 y el sample
        // suena siempre a su pitch original sin transponer (síntoma: "todas las notas
        // suenan igual" dentro del rango cubierto por cada multisample).
        rootMidi = Number.isFinite(zone.midi)
          ? Number(zone.midi)
          : (zoneMax > zoneMin
              ? Math.max(zoneMin, Math.min(zoneMax, targetMidi))
              : rootMidi);
      }
    }
    return { pickedLayerName, trimDeMuestra, sampleBuffer, zoneMin, zoneMax, zonePlayStartSec, zonePlayEndSec, zoneLoopStartSec, zoneLoopEndSec, rootMidi, centsDeLaMuestra, centsDeAtaqueDeLaMuestra, brilloDeLaMuestra, otraToma, sueltasDeLaZona };
  }

  // LA OTRA TOMA DE LA MISMA NOTA (2026-10-24): si la zona trae varias grabaciones de la misma nota y capa (round-robin,
  // p. ej. Emily rr1/rr2), la siguiente del cursor. El doble de la guitarra rítmica la usa en vez de desafinar el mismo
  // buffer: dos tomas de verdad, no un coro.
  function otraTomaDeLaZona(capasDeLaZona, cursor, capaElegida) {
    if (!Array.isArray(capasDeLaZona) || capasDeLaZona.length < 2) return null;
    const siguiente = capasDeLaZona[(cursor + 1) % capasDeLaZona.length];
    if (!siguiente || !siguiente.buffer || siguiente.buffer === (capaElegida && capaElegida.buffer)) return null;
    return { buffer: siguiente.buffer, cents: Number(siguiente.centsDeAfinacion) || 0, inicioSec: Number(siguiente.playStartSec) || 0 };
  }
  /** FASE POR NOTA: la doma de agudos de la cuerda frotada (corte del filtro según la altura). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function domarAgudosDeCuerda(entrada) {
    let { sampleCutoff } = entrada;
    const { isBowedStringSample, activeRealBank, domaAgudosCuerdaOn, alturaDeCuerda, alturaExtremaCuerda } = entrada;
    if (isBowedStringSample) {
      // NITIDEZ del fiddle: el techo 4600 Hz (puesto contra el "demasiado agudo" del
      // ensemble) tapaba justo la banda de aire/definición del arco del violín SOLISTA
      // (5-8 kHz) → "no se oye nítido". El violín/fiddle lead abre hasta 7000; el
      // cello y los colchones de cuerdas (backing) conservan su techo domado.
      // Knob en vivo: window.STRING_LEAD_CEILING (Hz, rango 3000-12000).
      const isFiddleVoice = /(violin|fiddle)/.test(String(activeRealBank || ""));
      const fiddleLeadCeiling = Number.isFinite(Number(window.STRING_LEAD_CEILING))
        ? clamp(Number(window.STRING_LEAD_CEILING), 3000, 12000) : 7000;
      // ESTE 4600 ES EL TECHO REAL DEL BRILLO DE LAS CUERDAS — y el sospechoso de que
      // clásica y orquestal suenen "densas y turbias, como altavoces viejos".
      //
      // El comentario de abajo ya lo insinúa ("sin volver al 4600 que velaba todo"), pero
      // ese 4600 se quedó para todo lo que NO es fiddle, o sea justo para clásica. Los
      // datos acompañan: celtic, que usa la voz de fiddle con techo 7000, llega a 10.595 Hz
      // de rango espectral en el render y classical se queda en 6.530.
      //
      // NO SE SUBE EL DEFAULT, y conviene explicar por qué. Se probó a 6600 y se midió con
      // la sonda de timbre sobre el violín AISLADO: el `brillo` bajaba de 1.8 a 1.6, o sea
      // lo contrario de lo buscado. Repitiendo la MISMA configuración dos veces, el
      // centroide varía ~96 Hz entre corridas —o sea que las diferencias de ese orden son
      // ruido— pero `brillo` y `nivel_db` salen estables (0.0), así que esa bajada no es
      // ruido. Sin entender por qué abrir el filtro oscurece, subirlo sería cambiar el
      // sonido de clásica a ciegas.
      //
      // Queda el knob para decidirlo DE OÍDO en diez segundos, que es lo que aquí falta:
      //     window.STRING_CONCERT_CEILING = 6600
      const techoConcierto = Number.isFinite(Number(window.STRING_CONCERT_CEILING))
        ? clamp(Number(window.STRING_CONCERT_CEILING), 3000, 12000) : 4600;
      const stringCeiling = /(cello)/.test(String(activeRealBank || ""))
        ? 5200 : (isFiddleVoice ? fiddleLeadCeiling : techoConcierto);
      // El techo 7000 del fiddle se abrió para la NITIDEZ del arco en registro cantábile
      // (celta), pero es plano: en la cima (donde las ff llevan hasta un 22% de energía en
      // 5-9 kHz, medido en A5) deja pasar el sisear metálico. Baja con la altura → conserva
      // el aire del arco abajo y corta el filo arriba, sin volver al 4600 que velaba todo.
      const techoPorAltura = domaAgudosCuerdaOn
        ? (stringCeiling - alturaDeCuerda * 2200 - alturaExtremaCuerda * 1200)
        : stringCeiling;
      sampleCutoff = Math.min(sampleCutoff, techoPorAltura);
    }
    return { sampleCutoff };
  }
  // EL VIBRATO DEL VIOLINISTA NO ES UN SENO FIJO (2026-11-11, el usuario: «la vibración del arco» y «suena a gaita»).
  // Entre notas ya variaba; DENTRO de la nota era un LFO perfecto de velocidad y anchura constantes, lo que el oído
  // marca como máquina. Un violinista acelera, frena y abre el vibrato mientras sostiene: tramos de 0,25-0,5 s con
  // la velocidad ±8 % y la anchura entre el 80 y el 115 % de la de la nota (con el mismo techo de ±34 cents).
  // (Sacado de vibratoDeLaVoz el 2026-11-18, sin cambiar una línea ni el orden de las tiradas de azar.)
  function vibratoQueRespiraDelViolinista({ vibratoOsc, vibratoDepth, time, duration, vibratoDelayFinal, vibratoRateFinal, vibratoCentsFinal }) {
    const finDelVibrato = time + Math.max(0, Number(duration) || 0);
    let instanteDelTramo = time + vibratoDelayFinal + 0.18;
    for (let tramo = 0; tramo < 12 && instanteDelTramo < finDelVibrato; tramo += 1) {
      instanteDelTramo = Math.min(finDelVibrato, instanteDelTramo + 0.25 + AzarDeAudio.tirar() * 0.25);
      vibratoOsc.frequency.linearRampToValueAtTime(vibratoRateFinal * (0.92 + AzarDeAudio.tirar() * 0.16), instanteDelTramo);
      vibratoDepth.gain.linearRampToValueAtTime(Math.min(34, vibratoCentsFinal * (0.8 + AzarDeAudio.tirar() * 0.35)), instanteDelTramo);
    }
  }
  /** FASE POR NOTA: el vibrato de la voz (viento, metal, cuerda celta, guitarra flamenca, bajo). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function vibratoDeLaVoz(entrada) {
    let { vibratoOsc, vibratoDepth } = entrada;
    const { breathyWindBank, brassBank, celticStringBank, flamencoGuitarVibrato, bassVibrato, hasBakedVibrato, stable, vibratoDeDanzaCelta, noteNorm, duration, time, source } = entrada;
    // EL VIBRATO DE UN VIOLINISTA (2026-10-24, «violines raros»; el banco está afinado, deriva media 10 cents). El solista de
    // cuerda iba a 4,4-5,6 Hz y ±14-30 cents que la intensidad, el azar y la floración llevaban a una mediana de ±27, un
    // p90 de ±38 y picos de ±52: lento y ancho, lo que el oído toma por desafinar (o por gaita). Un violinista vibra a
    // 5,5-7 Hz y ±20-30 cents (Seashore, Prame, MacLeod). Violín, fiddle y viola: 5,4-6,6 Hz y ±14-24 con techo de ±34
    // (simulado: mediana ±23, p90 ±32, ~6 Hz). La danza celta tiene su rama y no cambia. Knob: VIBRATO_DE_VIOLINISTA.
    const vibratoDeViolinista = entrada.esViolinSolista === true && !vibratoDeDanzaCelta && window.VIBRATO_DE_VIOLINISTA !== false;
    if ((breathyWindBank || brassBank || celticStringBank || flamencoGuitarVibrato || bassVibrato) && !hasBakedVibrato) {
      vibratoOsc = audioCtx.createOscillator();
      vibratoDepth = audioCtx.createGain();
      vibratoOsc.type = "sine";
      const vibratoRateHz = bassVibrato
        ? (4.5 + AzarDeAudio.tirar() * 1.0)
        : flamencoGuitarVibrato
        ? (stable ? 6.2 : 5.6 + AzarDeAudio.tirar() * 1.4)
        : vibratoDeDanzaCelta
        ? (4.4 + AzarDeAudio.tirar() * 0.7)                           // danza: lento, como el vídeo (~4,7 Hz)
        : vibratoDeViolinista
        ? (stable ? 6.0 : 5.4 + AzarDeAudio.tirar() * 1.2)
        : celticStringBank
        ? (stable ? 5.0 : 4.4 + AzarDeAudio.tirar() * 1.2)            // fiddle: algo más lento que el ney
        : brassBank
          ? (stable ? 5.2 : 4.8 + AzarDeAudio.tirar() * 0.8)
          : (stable ? 5.6 : 4.8 + AzarDeAudio.tirar() * 1.8);
      const vibratoCentsTarget = (bassVibrato
        ? (5 + AzarDeAudio.tirar() * 4)                               // bajista: estrecho, se nota como vida, no como efecto
        : flamencoGuitarVibrato
        ? (stable ? 5 : 3 + AzarDeAudio.tirar() * 5)                  // dedo sobre cuerda: perceptible, no warble
        : vibratoDeDanzaCelta
        ? (10 + AzarDeAudio.tirar() * 6)                              // danza: ±10-16 (antes 7-11, se perdía bajo el arco), vida y no efecto
        : celticStringBank
        // EL SOLISTA DE PHILHARMONIA YA VIBRA (2026-09-11, usuario en celta: "no suena a violinista humano").
        // pyin sobre sus tomas: ±5-8 cents a ~6 Hz grabados. Sumarle ±14-30 (hasta ±40 con la floración) a
        // 4,4-5,6 Hz eran dos vibratos a distinta velocidad batiendo entre sí. Solo un toque que lo haga crecer
        // 2026-09-16: el violín de U Iowa NO vibra (medido: ±1-4 cents contra los ±18 del
        // solista de VSCO-2 que se retiró), así que el vibrato lo pone entero el motor y ya
        // no hay dos vibratos batiendo entre sí. Por eso desaparece la excepción del solista.
        ? (vibratoDeViolinista ? (stable ? 19 : 14 + AzarDeAudio.tirar() * 10) : (stable ? 18 : 14 + AzarDeAudio.tirar() * 16))   // fiddle: vibrato presente, "canta"
        : brassBank
          ? (stable ? 7 : 4 + AzarDeAudio.tirar() * 7)
          : (stable ? 16 : 12 + AzarDeAudio.tirar() * 18)) * (0.85 + noteNorm * 0.3);
      const vibratoOnsetDelay = bassVibrato
        ? (0.28 + AzarDeAudio.tirar() * 0.12)                         // entra tarde: solo las notas largas lo reciben
        : flamencoGuitarVibrato
        ? (stable ? 0.055 : 0.04 + AzarDeAudio.tirar() * 0.045)
        : vibratoDeDanzaCelta
        ? (0.14 + AzarDeAudio.tirar() * 0.1)                          // danza: la nota arranca recta y luego vibra
        : celticStringBank
        ? (stable ? 0.16 : 0.1 + AzarDeAudio.tirar() * 0.18)          // entra tras el ataque del arco; solo florece en notas largas
        : brassBank
          ? (stable ? 0.22 : 0.16 + AzarDeAudio.tirar() * 0.18)
          : (stable ? 0.2 : 0.12 + AzarDeAudio.tirar() * 0.23);
      // VIBRATO DE METRÓNOMO (2026-08-03, oído: "el saxo a veces suena un poco
      // artificial"). En la ruta de clips del AutoDJ (`stable`) los tres parámetros
      // eran CONSTANTES: 5,6 Hz exactos, 0,2 s de retardo exactos y la misma
      // profundidad para una misma altura, en TODAS las notas de todas las frases. Un
      // LFO matemáticamente perfecto es de las cosas que el oído marca como sintéticas
      // — un saxofonista varía el ancho y la velocidad de una nota a otra.
      //
      // Se humaniza en la REPRODUCCIÓN, no en la composición: el azar aquí no rompe la
      // idempotencia del clip (la idempotencia va de las NOTAS que se escriben, no de
      // cómo se toca cada una) y es exactamente lo que ya hace SAMPLE_ROUND_ROBIN, que
      // varía afinación y offset con Math.random sin mirar `stable`.
      //
      // La desviación es MODERADA y va centrada en los valores estables, que estaban
      // validados a oído: ±12% de velocidad, ±22% de profundidad y ±30% de retardo no
      // sacan al fiddle celta ni al metal de su carácter aprobado, solo les quitan la
      // regularidad de máquina.
      const humanizarVibrato = stable;
      const desvioVibrato = (amplitud) => (humanizarVibrato ? 1 + (AzarDeAudio.tirar() * 2 - 1) * amplitud : 1);
      // FLORACIÓN: el vibrato se ABRE en las notas largas — un intérprete lo deja
      // crecer mientras sostiene, y apenas lo usa en las cortas (donde además el
      // retardo de entrada ya lo impide). Hasta +35% en las notas de más de un segundo.
      const floracionVibrato = humanizarVibrato
        ? Math.min(1.35, 0.92 + Math.max(0, (Number(duration) || 0) - 0.3) * 0.55)
        : 1;
      const vibratoRateFinal = vibratoRateHz * desvioVibrato(0.12);
      // EL CLARINETE QUE CANTA VIBRA PRONTO (2026-11-16, el usuario: «al clarinete le falta un poco de maestría»). El
      // retardo de viento (0,12-0,35 s + 0,18 de apertura) dejaba recta toda nota de menos de medio segundo, que en
      // balkan, manouche o jazz son casi todas: medido en racenica, ±1,9 c en las notas largas y nada en el resto. En los
      // estilos donde el clarinetista vibra, entra al 20 % de la nota y se abre en un 25 % (con su techo de siempre);
      // por debajo de 0,2 s, recto (en una carrera nadie vibra). La orquesta y el celta no entran: allí toca recto.
      const clarineteQueCanta = entrada.clarineteQueCanta === true;
      if (clarineteQueCanta && !(Number(duration) >= 0.2)) { vibratoOsc = null; vibratoDepth = null; return { vibratoOsc, vibratoDepth }; }
      const vibratoDelayFinal = clarineteQueCanta
        ? Math.max(0.03, Math.min(vibratoOnsetDelay, Number(duration) * 0.2) * desvioVibrato(0.3))
        : Math.max(0.03, vibratoOnsetDelay * desvioVibrato(0.3));
      const aperturaDelVibrato = clarineteQueCanta ? Math.min(0.18, Number(duration) * 0.25) : 0.18;
      const topeDeFlautaDePico = entrada.flautaDePico ? (Number.isFinite(Number(window.VIBRATO_FLAUTA_DE_PICO_CENTS)) ? Number(window.VIBRATO_FLAUTA_DE_PICO_CENTS) : 6) : Infinity;
      const vibratoCentsFinal = Math.min(vibratoDeViolinista ? 34 : Infinity, topeDeFlautaDePico, vibratoCentsTarget * desvioVibrato(0.22) * floracionVibrato);
      vibratoOsc.frequency.setValueAtTime(vibratoRateFinal, time);
      vibratoDepth.gain.setValueAtTime(0.0001, time);
      vibratoDepth.gain.setValueAtTime(0.0001, time + vibratoDelayFinal);
      vibratoDepth.gain.linearRampToValueAtTime(vibratoCentsFinal, time + vibratoDelayFinal + aperturaDelVibrato);
      if (vibratoDeViolinista) vibratoQueRespiraDelViolinista({ vibratoOsc, vibratoDepth, time, duration, vibratoDelayFinal, vibratoRateFinal, vibratoCentsFinal });
      vibratoOsc.connect(vibratoDepth);
      vibratoDepth.connect(source.detune);
    }
    return { vibratoOsc, vibratoDepth };
  }
  /** FASE POR NOTA: la cadena de efectos por banco (saturación de metal, colina del puente del violín, parche del banjo, presencia de la guitarra del alma…). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function cadenaDeEfectosDeLaMuestra({ useBrassSaturation, filter, pan, sampleFxNodes, isBassSample, activeRealBank, esVozDeFiddle, esColinaDelPuente, esFiddleDeApoyo, esParcheDelBanjo, isRealTrumpetSample, velocity, sampleBankLower, isFlamencoGuitarSample, guitarraDelAlmaConPresencia, domaAgudosCuerdaOn, alturaDeCuerda, brilloDeLaMuestra }) {
    // EL BRILLO DE ESTA TOMA (2026-11-12): el estante que la lleva a la curva suave de su banco (brilloDb del manifest,
    // scripts/build/igualar-brillo-por-muestra.py). Sin él, en el violín de Iowa cada pocas notas sonaba otro instrumento.
    if (Number(brilloDeLaMuestra)) {
      const estanteDeLaToma = audioCtx.createBiquadFilter();
      estanteDeLaToma.type = 'highshelf';
      estanteDeLaToma.frequency.value = 1800;
      estanteDeLaToma.gain.value = Number(brilloDeLaMuestra);
      filter.connect(estanteDeLaToma);
      sampleFxNodes.push(estanteDeLaToma);
      filter = estanteDeLaToma;
    }
    // EL VALLE DE LA NARIZ del violín y la viola de Iowa (2026-10-21), delante de cualquier rama: ver ArcoDelViolin.valleDeLaNariz.
    if (window.ArcoDelViolin && typeof window.ArcoDelViolin.valleDeLaNariz === 'function') {
      filter = window.ArcoDelViolin.valleDeLaNariz(audioCtx, filter, sampleFxNodes, { banco: activeRealBank });
    }
    if (useBrassSaturation) {
      const brassDrive = audioCtx.createGain();
      // 2.1→1.6 (oído 07-23 "trompetas nasales y sucias"): el drive alto empujaba el tanh a la
      // zona de distorsión audible en el PRESET synth (el fallback cuando el banco real no está
      // cargado) → "trompetilla sucia". 1.6 conserva el filo metálico sin la mugre.
      brassDrive.gain.value = 1.6;
      const brassShaper = shaperDeVoz(audioCtx);
      brassShaper.curve = getBrassSaturationCurve();
      brassShaper.oversample = window.oversampleDeVoz?.("2x") ?? "2x";
      const brassPost = audioCtx.createGain();
      brassPost.gain.value = 0.62;   // compensación del drive menor (0.55×2.1 ≈ 0.62×1.6 de techo)
      // La saturación genera armónicos POR ENCIMA del lowpass de entrada → chirrido
      // ultra-agudo. Un lowpass DESPUÉS del shaper corta ese chirrido y deja el MORDIENTE
      // metálico de medios (2-4kHz) = "metal con bite" sin raspar los agudos.
      const brassTame = audioCtx.createBiquadFilter();
      brassTame.type = "lowpass";
      brassTame.frequency.value = 5200;   // 4400→5200: más aire (el corte bajo encajonaba = "nasal")
      brassTame.Q.value = 0.6;
      // CUERPO: realce de medios-graves (la fundamental/calor de la trompeta ~300-600Hz)
      // para que tenga cuerpo y no suene fina. Mordiente arriba + cuerpo abajo = metal pleno.
      // +5→+3.5 dB: la campana fuerte en 420 con el lowpass bajo era la receta del "boxy/nasal".
      const brassBody = audioCtx.createBiquadFilter();
      brassBody.type = "peaking";
      brassBody.frequency.value = 420;
      brassBody.Q.value = 0.7;
      brassBody.gain.value = 3.5;
      filter.connect(brassDrive);
      brassDrive.connect(brassShaper);
      brassShaper.connect(brassPost);
      brassPost.connect(brassTame);
      brassTame.connect(brassBody);
      brassBody.connect(pan);
      sampleFxNodes.push(brassDrive, brassShaper, brassPost, brassTame, brassBody);
    } else if (isBassSample && typeof getBrassSaturationCurve === "function") {
      // AMPLI DE BAJO por voz: el sample bass-electric es "redondo" (casi todo
      // fundamental 60-100 Hz) → en altavoces normales NO SE OYE aunque el nivel
      // sea correcto (medido: buffers sanos 0.6-0.96 y aún así "apenas se escucha").
      // Un bajo "de verdad" se oye por el GROWL: saturación suave (armónicos) +
      // presencia en medios (700-900 Hz) — lo que hace un ampli de bajo real.
      // Knobs en vivo: BASS_AMP_DRIVE (def 2.6), BASS_GROWL_DB (def 6).
      // CONTRABAJO (upright, jazz/blues/salsa/bossanova): nada de saturación de
      // eléctrico — perfil redondo: drive mínimo (el shaper casi lineal), growl
      // más suave y en zona de "madera" (450 Hz), lowpass más cerrado. El
      // compresor de sustain SÍ se queda (el pizzicato decae aún más rápido).
      const isUprightBass = /upright/.test(String(activeRealBank || ""));
      const bassDrive = audioCtx.createGain();
      bassDrive.gain.value = isUprightBass
        ? 1.15
        // 1.7→2.6 VALIDADO A OÍDO (2026-07-08, lofi): el banco CC0 que sustituyó
        // al NC por licencia es más fino/DI ("cuerda golpeada, no suena a bajo");
        // con el ampli caliente recupera el cuerpo del banco antiguo.
        : (Number.isFinite(Number(window.BASS_AMP_DRIVE))
          ? clamp(Number(window.BASS_AMP_DRIVE), 1, 4) : (/^(house|deephouse|techhouse)$/.test(String(state.autoComposerGenre || '').toLowerCase()) ? 1.4 : 2.6));   // EN HOUSE, AMPLI SUAVE (2026-12-13, ficha contra referencias): el ampli de banda (2,6 y +9 dB en 780 Hz) dejaba el bajo grabado de disco-house y soulful todo en medios (500 Hz sobre el máximo, 63 Hz bajo el mínimo). 1,4 y +1 dB: 63 Hz −7,4 → −6,6, 1 kHz −8,0 → −11,0
      const bassShaper = shaperDeVoz(audioCtx);
      bassShaper.curve = getBrassSaturationCurve();
      bassShaper.oversample = window.oversampleDeVoz?.("2x") ?? "2x";
      // COMPRESOR DE SUSTAIN (la clave del bajo "gordo"): la cuerda del sample
      // decae naturalmente (medido: pico 0.36 → 0.1 en 1 s) y el oído percibe el
      // nivel SOSTENIDO, no el pico → por eso "se oye pero muy bajo" aunque
      // subiéramos la ganancia. Igual que el comp del amp de guitarra: aplasta
      // el pico y LEVANTA la cola = nota constante, como un bajo producido.
      const bassComp = audioCtx.createDynamicsCompressor();
      bassComp.threshold.value = -32; bassComp.ratio.value = 7;
      bassComp.attack.value = 0.008; bassComp.release.value = 0.18; bassComp.knee.value = 8;
      const bassPost = audioCtx.createGain();
      // NIVEL DEL BAJO SAMPLEADO (barrido 2026-07-09: bajo ATRONA +8..+16 sobre
      // drums en banda/world): el recorte útil vive AQUÍ, post-compresor (lección
      // del acid: recortar la ENTRADA de un comp 7:1 se divide entre 7 y apenas
      // baja nada — el nivel es el post). 1.4→0.9 ≈ −3.8 dB efectivos.
      // Knob: window.BASS_CHAIN_POST_TRIM (def 0.9).
      bassPost.gain.value = Number.isFinite(Number(window.BASS_CHAIN_POST_TRIM))
        ? Math.max(0.3, Math.min(2, Number(window.BASS_CHAIN_POST_TRIM))) : 0.9;
      // Lowpass tras el shaper: deja el growl de medios y corta el chirrido agudo.
      const bassTame = audioCtx.createBiquadFilter();
      bassTame.type = "lowpass";
      bassTame.frequency.value = isUprightBass ? 1800 : 2400;
      bassTame.Q.value = 0.5;
      // GROWL: presencia en medios — la zona que los altavoces pequeños SÍ reproducen.
      // En el upright, más suave y en la zona de "madera" (450 Hz) para que se oiga
      // el contrabajo sin convertirlo en eléctrico.
      const bassGrowl = audioCtx.createBiquadFilter();
      bassGrowl.type = "peaking";
      bassGrowl.frequency.value = isUprightBass ? 450 : 780;
      bassGrowl.Q.value = 0.8;
      // 6→9 dB validado a oído junto al drive 2.6 (banco CC0 sin growl propio).
      const growlDbBase = Number.isFinite(Number(window.BASS_GROWL_DB))
        ? clamp(Number(window.BASS_GROWL_DB), 0, 12) : (/^(house|deephouse|techhouse)$/.test(String(state.autoComposerGenre || '').toLowerCase()) ? 1 : 9);
      bassGrowl.gain.value = isUprightBass ? Math.min(growlDbBase, 5) : growlDbBase;
      // Limpieza subsónica: <35 Hz solo come headroom del limiter.
      const bassHp = audioCtx.createBiquadFilter();
      bassHp.type = "highpass";
      bassHp.frequency.value = 35;
      bassHp.Q.value = 0.5;
      filter.connect(bassDrive);
      bassDrive.connect(bassShaper);
      bassShaper.connect(bassComp);
      bassComp.connect(bassPost);
      bassPost.connect(bassTame);
      bassTame.connect(bassGrowl);
      bassGrowl.connect(bassHp);
      bassHp.connect(pan);
      sampleFxNodes.push(bassDrive, bassShaper, bassComp, bassPost, bassTame, bassGrowl, bassHp);
    } else if (esVozDeFiddle) {
      window.ArcoDelViolin.conectarVozDeFiddle(audioCtx, filter, pan, sampleFxNodes);
    } else if (esColinaDelPuente) {
      window.ArcoDelViolin.conectarColinaDelPuente(audioCtx, filter, pan, sampleFxNodes, { banco: activeRealBank });
    } else if (esFiddleDeApoyo) {
      window.ArcoDelViolin.conectarFiddleDeApoyo(audioCtx, filter, pan, sampleFxNodes);
    } else if (esParcheDelBanjo) {
      window.ParcheDelBanjo.conectarParche(audioCtx, filter, pan, sampleFxNodes);
    } else if (isRealTrumpetSample) {
      // TROMPETA REAL: presencia sin "nariz". El highshelf anterior a 2.8 kHz y
      // +6 dB empujaba justo el formante estrecho del sample, volviéndolo nasal.
      // Primero recortamos un poco 1.6 kHz (honk), luego añadimos aire más arriba.
      // Knobs en vivo: window.TRUMPET_NASAL_CUT_DB (def -2.4), TRUMPET_PRESENCE_DB (def 2.4).
      const trumpetNasalCut = audioCtx.createBiquadFilter();
      trumpetNasalCut.type = "peaking";
      trumpetNasalCut.frequency.value = 1650;
      trumpetNasalCut.Q.value = 1.05;
      trumpetNasalCut.gain.value = Number.isFinite(Number(window.TRUMPET_NASAL_CUT_DB))
        ? clamp(Number(window.TRUMPET_NASAL_CUT_DB), -6, 0)
        : -2.4;
      const trumpetPresence = audioCtx.createBiquadFilter();
      trumpetPresence.type = "highshelf";
      trumpetPresence.frequency.value = 4200;
      const trumpetPresenceDbBase = Number.isFinite(Number(window.TRUMPET_PRESENCE_DB))
        ? clamp(Number(window.TRUMPET_PRESENCE_DB), 0, 6)
        : 2.4;
      trumpetPresence.gain.value = trumpetPresenceDbBase * (0.35 + clamp(Number(velocity) || 0, 0, 1.2) * 0.35);
      filter.connect(trumpetNasalCut);
      trumpetNasalCut.connect(trumpetPresence);
      trumpetPresence.connect(pan);
      sampleFxNodes.push(trumpetNasalCut, trumpetPresence);
    } else if (/sax|saxophone/.test(sampleBankLower) && typeof getBrassSaturationCurve === "function") {
      // SAX: caña con FILO metálico. La ruta genérica lo dejaba SORDO ("parece clarinete,
      // le falta metal") porque el sax no es isBrassSample ni trumpet → no recibía bite ni
      // presencia. Le damos: mordida suave de caña (saturación, menos que el metal) +
      // lowpass más abierto (6 kHz, deja aire/caña) + presencia highshelf ~3 kHz escalada
      // con la velocity (acento = más brillo, como el formante real) + cuerpo en la
      // fundamental. Knobs en vivo: window.SAX_DRIVE (def 1.5), window.SAX_PRESENCE_DB (def 5).
      const saxDrive = audioCtx.createGain();
      saxDrive.gain.value = Number.isFinite(Number(window.SAX_DRIVE)) ? clamp(Number(window.SAX_DRIVE), 1, 3) : 1.5;
      const saxShaper = shaperDeVoz(audioCtx);
      saxShaper.curve = getBrassSaturationCurve();
      saxShaper.oversample = window.oversampleDeVoz?.("2x") ?? "2x";
      const saxPost = audioCtx.createGain();
      saxPost.gain.value = 0.7;
      const saxTame = audioCtx.createBiquadFilter();
      saxTame.type = "lowpass";
      saxTame.frequency.value = 6000;   // más abierto que el metal (4400): aire/caña del sax
      saxTame.Q.value = 0.6;
      const saxPresence = audioCtx.createBiquadFilter();
      saxPresence.type = "highshelf";
      saxPresence.frequency.value = 3000;
      const saxPresenceDb = Number.isFinite(Number(window.SAX_PRESENCE_DB)) ? clamp(Number(window.SAX_PRESENCE_DB), 0, 10) : 5;
      saxPresence.gain.value = saxPresenceDb * (0.55 + clamp(Number(velocity) || 0, 0, 1.2) * 0.5);
      const saxBody = audioCtx.createBiquadFilter();
      saxBody.type = "peaking"; saxBody.frequency.value = 350; saxBody.Q.value = 0.7; saxBody.gain.value = 3;
      filter.connect(saxDrive);
      saxDrive.connect(saxShaper);
      saxShaper.connect(saxPost);
      saxPost.connect(saxTame);
      saxTame.connect(saxPresence);
      saxPresence.connect(saxBody);
      saxBody.connect(pan);
      sampleFxNodes.push(saxDrive, saxShaper, saxPost, saxTame, saxPresence, saxBody);
    } else if (isFlamencoGuitarSample) {
      const guitarBody = audioCtx.createBiquadFilter();
      guitarBody.type = "peaking";
      guitarBody.frequency.value = 220;
      guitarBody.Q.value = 0.85;
      // Sobre base electrónica (guitarraDelAlmaConPresencia): menos cuerpo, presencia en vez de doma, techo arriba.
      // EN EL FLAMENCO DE SIEMPRE, ABIERTA TAMBIÉN (2026-11-24, «¿y hacerlo un poco más bonito?»; el oído del 07-18:
      // «sucia, sin brillo, lejana»). Medido en el banco de timbre: la rítmica caía 31 dB de medios (250-800 Hz) a
      // agudos (2-5 kHz) y 51 hasta el aire; la nailon grabada de verdad (guitar-spanish/classical, UIowa) cae 12-32 y
      // la referencia de flamenco 18. Las muestras FreePats ya son oscuras de origen (45-64 dB por nota): esta cadena
      // las oscurecía más (cuerpo +4,2, −2,6 dB en el chasquido de 3,1 kHz, techo a 6,1 kHz). Ahora cuerpo +2,5,
      // presencia +1,5 en 3,2 kHz y techo a 9,5 kHz; sobre base electrónica sigue la variante de arriba.
      guitarBody.gain.value = guitarraDelAlmaConPresencia ? 1.5 : 2.5;
      const guitarWood = audioCtx.createBiquadFilter();
      guitarWood.type = "peaking";
      guitarWood.frequency.value = 920;
      guitarWood.Q.value = 0.9;
      guitarWood.gain.value = 2.4;
      const guitarClickTame = audioCtx.createBiquadFilter();
      guitarClickTame.type = "peaking";
      guitarClickTame.frequency.value = 3200;
      guitarClickTame.Q.value = 0.8;
      guitarClickTame.gain.value = guitarraDelAlmaConPresencia ? 3 : 1.5;
      const guitarAir = audioCtx.createBiquadFilter();
      guitarAir.type = "lowpass";
      guitarAir.frequency.value = guitarraDelAlmaConPresencia ? 10500 : 9500;
      guitarAir.Q.value = 0.55;
      filter.connect(guitarBody);
      guitarBody.connect(guitarWood);
      guitarWood.connect(guitarClickTame);
      guitarClickTame.connect(guitarAir);
      guitarAir.connect(pan);
      sampleFxNodes.push(guitarBody, guitarWood, guitarClickTame, guitarAir);
    } else if (domaAgudosCuerdaOn && alturaDeCuerda > 0.02) {
      // DOMA DEL FILO (violín/viola agudos). Dip en 3 kHz proporcional a la altura: es donde
      // el análisis del banco sitúa el 40-70% de la energía de las notas ff altas, y donde el
      // oído humano es más sensible (curva de Fletcher-Munson). Q 0.9 = una banda ancha
      // (2-4.5 kHz) para que suene a "menos estridente", no a filtro notch audible.
      // Se compensa con un realce suave del CUERPO (500 Hz) para que la nota no quede fina:
      // quitar filo sin devolver cuerpo es lo que produce el violín "de juguete".
      const cuerdaFiloTame = audioCtx.createBiquadFilter();
      cuerdaFiloTame.type = "peaking";
      cuerdaFiloTame.frequency.value = 3000;
      cuerdaFiloTame.Q.value = 0.9;
      const profundidadDip = Number.isFinite(Number(window.STRING_HIGH_TAME_DB))
        ? clamp(Number(window.STRING_HIGH_TAME_DB), 0, 12) : 5;
      cuerdaFiloTame.gain.value = -(0.8 + alturaDeCuerda * profundidadDip);
      const cuerdaCuerpo = audioCtx.createBiquadFilter();
      cuerdaCuerpo.type = "peaking";
      cuerdaCuerpo.frequency.value = 500;
      cuerdaCuerpo.Q.value = 0.7;
      cuerdaCuerpo.gain.value = alturaDeCuerda * 2.2;
      filter.connect(cuerdaFiloTame);
      cuerdaFiloTame.connect(cuerdaCuerpo);
      cuerdaCuerpo.connect(pan);
      sampleFxNodes.push(cuerdaFiloTame, cuerdaCuerpo);
    } else {
      filter.connect(pan);
    }
  }
  /** FASE POR NOTA: el ampli de guitarra por voz o compartido (drive, envío de reverb, trim tras el ampli). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function ampliDeGuitarraDeLaVoz(entrada) {
    let { ampCompartidoDeVoz, guitarAmpNodes, guitarVoiceDriveUsed } = entrada;
    const { realGuitarMode, ampCtx, wantVoiceAmp, ampDrive, requestedTrackId, reverbSendForAmp, trimPorVozPostAmp, gain, isBassSample, activeRealBank, guitarDoubleNodes } = entrada;
    if (realGuitarMode && ampCtx && wantVoiceAmp) {
      // MENOS GANANCIA EN LA PISTA QUE APILA CUERDAS (2026-08-16, medido con
      // `npm run eval:ampsuma`). Desde que el amp es COMPARTIDO por pista (08-04) el
      // WaveShaper ve la SUMA de las cuerdas, no una nota — que es lo realista y lo que da
      // el power chord— pero los voiceDrive de la tabla se calibraron en el mundo anterior,
      // con una cadena POR NOTA. Ahí un drive de 112 era inofensivo: cada cuerda se
      // saturaba por separado y la suma recuperaba el ataque. Al colapsarlas en un solo
      // clipper, el mismo drive borra la diferencia entre cuerdas.
      //   Medido (metal, voiceDrive 112, power chord de 2 notas): la cresta —el ataque de
      //   la púa— cae de 7,07 a 4,31 dB, y la energía por encima de 3 kHz casi se dobla
      //   (0,54 % → 0,80 %). Con 6 cuerdas: cresta 8,57 → 4,50 y agudos 1,24 % → 2,61 %.
      //   El daño escala con el drive: en blues (voiceDrive 20) la misma medida da 0,37 dB
      //   de pérdida, o sea nada — y de blues nunca se ha quejado nadie. La escala completa
      //   (pérdida de ataque con 2 cuerdas): drive 112 → 2,76 dB · 70 → 2,03 · 45 → 1,22 ·
      //   30 → 0,80 · 20 → 0,37.
      // Solo se topa la pista de ACORDES: el lead toca notas sueltas, nunca suma, y con una
      // sola voz el amp compartido mide idéntico al de por voz (delta 0,24 dB) — tocarle el
      // drive sería quitarle carácter sin motivo. Coincide con la práctica de estudio: la
      // rítmica de metal se graba con menos ganancia de la que se cree, justo para que el
      // power chord tenga definición.
      // 45 y no 60 porque de 112 a 45 el TIMBRE casi no cambia: la curva de distorsión es
      // ((3+k)·x·20·deg)/(π + k·|x|), y con |x|=0,5 da 0,340 para k=112 y 0,327 para k=45 —
      // saturada, k apenas mueve la forma. Lo que de verdad cambia el drive alto es el
      // preamp (1 + d/24: 5,67 vs 2,87), o sea cuánto se empuja la señal a la zona plana.
      // Por eso bajarlo recupera ataque sin quitar el carácter distorsionado, y por eso el
      // riesgo del episodio "suena a country" es bajo aquí (aquello fue drive de un dígito).
      // Knob para moverlo en vivo sin recargar: window.GUITAR_SHARED_CHORD_DRIVE_CAP
      // (false = desactivar el tope). Escala medida arriba para subirlo o bajarlo de oído.
      let driveDeEstaPista = ampDrive;
      // LA GUITARRA METAL DE LOS DUROS (2026-10-08): techno, hardtechno e industrial no tienen fila en la tabla de
      // tono y caen al rango neutro (16-30, «suena a country»). Su pista toca power chords de metal: drive de metal
      // (el tope de acordes de metal es 78; aquí no aplica porque el nombre no lleva rhythm/chord).
      if (String(requestedTrackId || '') === 'guitarra_metal' || (requestedTrackId === 'banda_del_alma' && window.MaquinaDelAlma?.banda?.distorsion?.())) driveDeEstaPista = Math.max(driveDeEstaPista, 76);
      // TOPE GENERAL DEL AMPLI POR VOZ, para fijar el número A OÍDO (2026-08-25). Desde
      // que `guitar-electric` entra al ampli, los voiceDrive de la tabla (metal 82-112,
      // hardrock 62-88) suenan por esta ruta por primera vez: hasta ahora solo los
      // recorría la `guitar-electric-clean`. El tope de acordes de abajo cubre la rítmica,
      // pero el LEAD va sin techo, y mucho drive alarga el sustain hasta que las notas se
      // ligan — que se percibe como nervio y prisa, no como más distorsión.
      // Sin valor por defecto: manda la tabla, que es lo diseñado. Para probar en vivo sin
      // recargar: window.GUITAR_VOICE_DRIVE_CAP = 60 (o 45, o 80) — afecta a TODAS las
      // pistas de guitarra; el tope de acordes sigue aplicándose encima.
      // EL GUITARRISTA DE LA CANCIÓN (2026-08-28): su driveMul multiplica el drive de
      // la tabla del género — «dedos» limpia el canal (×0.35), «fuzz-wah»/«peso» lo
      // calientan (×1.35-1.4). Antes de los topes, que siguen protegiendo.
      const modeloGuitarrista = window.GuitarristaDeLaCancion
        ? window.GuitarristaDeLaCancion.modelo() : null;
      if (modeloGuitarrista && Number.isFinite(modeloGuitarrista.driveMul)) {
        driveDeEstaPista = Math.max(2, Math.min(95, driveDeEstaPista * modeloGuitarrista.driveMul));
      }
      // LA SOLISTA DE METAL LLEVA MENOS GANANCIA QUE LA RÍTMICA (2026-11-04, «chirrían las guitarras lead… siempre la
      // misma voz»). El drive de la tabla (82-112) por el guitarrista (×1,35-1,4) acababa SIEMPRE en el tope de 95, y
      // ahí el pedal por sección ya no cambia nada: todo está igual de plano. Medida sola: fizz en 2-3 kHz y el
      // centroide clavado toque lo que toque. Tope propio y, sobre él, el pedal de la sección (verso limpio, solo a
      // fondo), que es lo que hace que la voz cambie a lo largo de la canción. Las etapas y la pantalla de la solista
      // están en pantalla-de-guitarra.js; el eco y la voz, en pedalera-de-la-solista.js.
      // Knob: window.GUITAR_SOLISTA_METAL_DRIVE = 70 (tope; false = sin tope propio).
      if (window.GUITAR_SOLISTA_METAL_DRIVE !== false && window.PedaleraDeLaSolista?.esSolistaDeMetal?.(requestedTrackId)) {
        const topeDeLaSolista = Number.isFinite(Number(window.GUITAR_SOLISTA_METAL_DRIVE)) ? Number(window.GUITAR_SOLISTA_METAL_DRIVE) : 58;
        driveDeEstaPista = Math.min(driveDeEstaPista, window.PedaleraDeLaSolista.driveDeLaSeccion(topeDeLaSolista));
      }
      const topeGeneralDeVoz = Number(window.GUITAR_VOICE_DRIVE_CAP);
      if (Number.isFinite(topeGeneralDeVoz) && topeGeneralDeVoz > 0) {
        driveDeEstaPista = Math.min(driveDeEstaPista, topeGeneralDeVoz);
      }
      const pistaApilaCuerdas = /rhythm|chord/.test(String(requestedTrackId || ''));
      const topeAcordes = window.GUITAR_SHARED_CHORD_DRIVE_CAP;
      if (pistaApilaCuerdas && topeAcordes !== false) {
        // EL TOPE SE COMÍA LA CAÑA DE LOS GÉNEROS DUROS (2026-08-30, oído: "las bandas
        // hacen el intento pero les falta calidad... es como un amago"). El tope existe con
        // razón —apilar tres cuerdas de un power chord con mucho drive embarra— pero era
        // FIJO en 45 para todos, y metal declara `voiceDrive: [82, 112]` y hardrock
        // [62, 88]: a la rítmica de metal le llegaba MENOS DE LA MITAD del drive que su
        // propio perfil pide. El género gritaba y el tope lo dejaba en un amago.
        //
        // Ahora el techo es POR GÉNERO: los duros suben (siguen por debajo de su voiceDrive
        // máximo, que es para la voz solista, no para tres cuerdas apiladas) y los limpios
        // se quedan donde estaban, que ahí el tope nunca fue el problema.
        // Knob: window.GUITAR_SHARED_CHORD_DRIVE_CAP = 45 recupera el tope único.
        const TOPE_POR_GENERO = {
          metal: 78, hardrock: 66, punk: 62, grunge: 58, stoner: 60,
          rock: 54, emo: 52, poppunk: 54, rocknroll: 46, funkrock: 42, indie: 40,
        };
        const generoAmpli = String(state.autoComposerGenre || '').toLowerCase();
        const topePorDefecto = Number.isFinite(Number(TOPE_POR_GENERO[generoAmpli]))
          ? TOPE_POR_GENERO[generoAmpli] : 45;
        const tope = Number.isFinite(Number(topeAcordes)) ? Number(topeAcordes) : topePorDefecto;
        driveDeEstaPista = Math.min(driveDeEstaPista, tope);
      }
      ampCompartidoDeVoz = getSharedGuitarVoiceAmp(ampCtx, 'g:' + requestedTrackId, driveDeEstaPista, instrumentOutSum || instrumentBus, reverbSendForAmp, trimPorVozPostAmp);
      if (ampCompartidoDeVoz) gain.connect(ampCompartidoDeVoz.input);
      // Sin amp compartido cada nota vuelve a tener su cadena: el tope no aplica (el mundo
      // para el que se calibró voiceDrive).
      else guitarAmpNodes = connectGuitarVoiceAmp(ampCtx, gain, ampDrive, instrumentOutSum || instrumentBus, reverbSendForAmp, trimPorVozPostAmp);
      guitarVoiceDriveUsed = ampCompartidoDeVoz ? driveDeEstaPista : ampDrive;
    } else if (realGuitarMode && ampCtx) {
      // DISTORSIONADA (ya trae distorsión de fábrica): la pasamos por el mismo ampli pero
      // con drive BAJO → toma el CABINET + medios ("voz" Marshall) y un pelín de sustain SIN
      // doble distorsión. Antes iba directa al bus = sample crudo, "le falta el ampli/Marshall".
      // Cap calibrado a oído: 6 = limpio-twang ("suena a country"), 14 = "un poco
      // sucias" (doble distorsión sobre el sample dist + se apila en los power
      // chords de la rítmica, una etapa POR NOTA). 10 = crunch presente sin mugre.
      // Ajustable en vivo sin recargar: window.GUITAR_CAB_DRIVE_CAP.
      const cabDriveCap = Number.isFinite(Number(window.GUITAR_CAB_DRIVE_CAP))
        ? Number(window.GUITAR_CAB_DRIVE_CAP) : 10;
      const cabDrive = Math.min((Number.isFinite(ampDrive) ? ampDrive : 10) * 0.2, cabDriveCap);
      ampCompartidoDeVoz = getSharedGuitarVoiceAmp(ampCtx, 'g:' + requestedTrackId, cabDrive, instrumentOutSum || instrumentBus, reverbSendForAmp, trimPorVozPostAmp);
      if (ampCompartidoDeVoz) gain.connect(ampCompartidoDeVoz.input);
      else guitarAmpNodes = connectGuitarVoiceAmp(ampCtx, gain, cabDrive, instrumentOutSum || instrumentBus, reverbSendForAmp, trimPorVozPostAmp);
      guitarVoiceDriveUsed = cabDrive;
    } else if (isBassSample && (instrumentOutSum || musicBus)) {
      // BAJO real: directo a la suma de voces (como el amp de guitarra). La ruta
      // por instrumentBus pasa por la cadena global de guitarra (tight highpass +
      // saturador) que CAPA LOS GRAVES → el bajo salía sin fundamental y "muy
      // bajo" aunque subiéramos makeup/growl. El bajo ya trae su propio ampli
      // por voz (drive+growl+highpass 35 Hz) — no necesita la cadena global.
      // En metal, antes del canal, el tono de pared grave (bajo-de-metal.js): fuera de metal devuelve el destino tal cual.
      const salidaDelBajo = salidaDeVozMelodica(ampCtx, requestedTrackId, instrumentOutSum || musicBus);
      gain.connect(window.BajoDeMetal ? window.BajoDeMetal.entrada(ampCtx, salidaDelBajo) : salidaDelBajo);
    } else if (activeRealBank && activeRealBank !== "none"
      && (/(guitar-flamenca|harp|cello|violin|viola|flute|recorder|transverse|oud|ney|qanun|kalimba|glass|vibraphone|marimba|xylophone|piano|upright|accordion|harmonium|bagpipe|clarinet|oboe|bassoon|trumpet|trombone|tuba|horn|sax|sitar|saz|dantranh|erhu|psaltery|tanpura|santur|pipe-organ|renaissance-organ|strings-ensemble|celesta|musicbox|tubular-bells|hang|ocarina|ukulele)/.test(String(activeRealBank))
        // NYLON (2026-09-09): las dos guitarras de tripa salían por la cadena de guitarra
        // ELÉCTRICA mientras la flamenca, de la misma familia, ya iba directa. Por defecto van
        // directas como ella; NYLON_POR_CADENA_ELECTRICA = true devuelve el grano de antes (A/B).
        || (/^(guitar-classical|guitar-spanish|guitar-acoustic-steel)$/.test(String(activeRealBank)))   // + la de acero (12-12): por la cadena eléctrica su nivel bailaba 20 dB según el drive del género; su nivel, en nivel-del-banco.js
        // EL BANJO, TAMBIÉN DIRECTO (2026-10-15, el usuario: «el banjo suena un poco sucio?»). Se dejó en la cadena de
        // guitarra «porque el grano le sienta bien», sin oírlo: en country esa cadena es la de la eléctrica (bitcrush
        // y ring-mod incluidos, ver apply-instrument-effects) y en celta satura y pliega. Un banjo es acústico.
        // BANJO_POR_CADENA_ELECTRICA = true devuelve la ruta de antes (A/B).
        || (String(activeRealBank) === 'banjo' && window.BANJO_POR_CADENA_ELECTRICA !== true))
      && (instrumentOutSum || musicBus)) {
      // ACÚSTICOS REALES (harp/cello/flute/oud...): MISMO bug que el bajo — la
      // cadena global de guitarra (tight highpass + saturador) les comía el
      // CUERPO y dejaba solo el transitorio metálico: el ARPA sonaba a
      // "cascabeles" irreconocibles, no a cuerda ("no es el volumen, son los
      // samples o cómo los manipulas" — cazado en vivo). Directo a la suma.
      // + órganos de tubos, sección de cuerdas, celesta, caja de música, campanas, hang, ocarina
      // y ukelele (2026-09-09, censo de rutas: 16 bancos reales caían al else): el tight +
      // saturador + plegador del bus de guitarra, gobernados por el drive del género, se comían
      // el pedal del órgano y el cuerpo de la sección. Fuera de la lista quedan A PROPÓSITO el
      // órgano rock y el clavinet: ahí el grano de la cadena les sienta bien (el banjo salió el 2026-10-15).
      // + sitar/saz/dantranh/erhu/psaltery (2026-09-09): no estaban en la lista y caían al
      // else de abajo, la cadena global de guitarra — el mismo "cascabeles" del arpa, en el
      // instrumento que más veces ha "sonado raro en indian". Y el SITAR lleva además su
      // caja: jawari en serie (puente que zumba) y envío al taraf compartido (cuerdas
      // simpáticas afinadas al raga vivo). Ver src/audio/sitar-taraf.js.
      const salidaAcustica = salidaDeVozMelodica(ampCtx, requestedTrackId, instrumentOutSum || musicBus);
      if (String(activeRealBank) === "sitar" && window.SitarTaraf && ampCtx && !window.__VOZ_ECONOMICA) {
        const puenteJawari = window.SitarTaraf.jawari(ampCtx);
        const nodoDeVozSitar = puenteJawari ? (gain.connect(puenteJawari), puenteJawari) : gain;
        nodoDeVozSitar.connect(salidaAcustica);
        const envioTaraf = window.SitarTaraf.conectar(ampCtx, nodoDeVozSitar, salidaAcustica);
        if (puenteJawari) guitarDoubleNodes.push(puenteJawari);   // se limpian en source.onended
        if (envioTaraf) guitarDoubleNodes.push(envioTaraf);
      } else {
        gain.connect(salidaAcustica);
        // RESONANCIA SIMPÁTICA (2026-09-09): piano con pedal, arpas, qanun, oud, saz, dan tranh y
        // salterio envían al banco de cuerdas sueltas de su instrumento (perfil por banco en
        // src/audio/resonancia-simpatica.js). Sin perfil devuelve null y no pasa nada.
        if (window.ResonanciaSimpatica && ampCtx && !window.__VOZ_ECONOMICA) {
          const envioResonancia = window.ResonanciaSimpatica.conectar(ampCtx, gain, salidaAcustica, String(activeRealBank));
          if (envioResonancia) guitarDoubleNodes.push(envioResonancia);   // se limpia en source.onended
        }
      }
      // ESPACIO: además de la salida SECA, enviar una copia al bus de reverb de
      // instrumentos (convolver de sala). Al ir directos a instrumentOutSum estos
      // acústicos se saltaban el reverbSend (que solo alimenta instrumentBus) y
      // sonaban "pegados"/secos frente a synths y guitarras, que sí tienen espacio.
      // El nivel lo modula el knob global state.instrumentReverb. El bajo NO entra
      // aquí a propósito (graves + reverb = barro).
      // EXCLUSIÓN por género con ESPACIO PROPIO: arabic/indian/ingravidez/ambient/newage/
      // cinematic/chillout ya tienen atmósfera/drone dedicado y sus voces SOSTENIDAS
      // (ney/drone/oud) ACUMULABAN la cola de reverb hasta disparar el musicBus a ~2.6 y
      // clippear el máster 5.8% (regresión "antes se oía más limpio"; verificado en vivo:
      // sin send, musicBus 2.6→0.9, clip 5.8%→0.1%). En arabic el wash de flauta ya se
      // había quitado a propósito (ver arabic-fidelity). El send sí ayuda en jazz/classical
      // (acústicos secos sin espacio propio), donde no hay drones que acumulen.
      // CELTIC añadido: ya trae reverb propio en su receta (0.18–0.46) Y un cello-drone
      // sostenido que acumula cola. El send ENCIMA daba DOBLE reverb → una de sus dos voces
      // solistas (fiddle + whistle) sonaba "muy lejos / como voz fantasma". Sin el send extra,
      // las voces vuelven al frente con el espacio de la receta. Mismo patrón que arabic.
      const genreOwnSpace = /^(arabic|indian|ingravidez|ambient|newage|cinematic|chillout|celtic)$/
        .test(String((state && state.autoComposerGenre) || "").toLowerCase());
      // …Y EL SEND OBEDECE AL ESPACIO QUE EL GÉNERO PIDE (2026-08-03, oído: "en flamenco
      // los espacios eran excesivos, y me ha pasado en más géneros"). La lista de arriba
      // es binaria y ya se ha quedado corta DOS veces —arabic primero, celtic después—,
      // porque el criterio real no es "tiene drone propio": es CUÁNTO ESPACIO QUIERE ESTE
      // GÉNERO, y eso ya está declarado en su perfil. Flamenco pide el sonido más seco de
      // los 37 perfiles (wet 0.10 / dry 0.90 — un tablao, no una iglesia) y este send le
      // metía la MISMA copia a la sala que a un orquestal, saltándose ese 0.10 por
      // completo: el perfil decía una cosa y la voz sonaba otra.
      //
      // Ahora el send se escala con el wet declarado, tomando 0.30 como el espacio "de
      // referencia" para el que se diseñó (la mediana de la tabla). flamenco 0.10 → un
      // tercio de send; jazz 0.22 → 0.73; orchestral 0.42 y para arriba → send pleno.
      // Sin dato fiable se deja el send entero: el arreglo solo actúa donde el género ha
      // dicho EXPRESAMENTE que quiere poco espacio, así que no toca lo que ya suena bien.
      if (reverbSendForAmp && !genreOwnSpace) {
        const wetDeclarado = Number(state && state.freeverbWet);
        const sigueAlPerfil = Number.isFinite(wetDeclarado) && wetDeclarado > 0;
        const escalaDelSend = sigueAlPerfil ? Math.max(0.15, Math.min(1, wetDeclarado / 0.30)) : 1;
        if (escalaDelSend >= 0.999 || !ampCtx) {
          gain.connect(reverbSendForAmp);
        } else {
          const sendConEspacioDelGenero = ampCtx.createGain();
          sendConEspacioDelGenero.gain.value = escalaDelSend;
          gain.connect(sendConEspacioDelGenero);
          sendConEspacioDelGenero.connect(reverbSendForAmp);
          guitarDoubleNodes.push(sendConEspacioDelGenero);   // se limpia en source.onended
        }
      }
    } else {
      gain.connect(salidaDeVozMelodica(ampCtx, requestedTrackId, instrumentBus || instrumentOutSum));
    }
    // LA VOZ SECA del banco de timbre (offline-song-export.js, opciones.tomaDeVoz): una copia antes del canal y la reverb.
    const tomaDeVoz = window.state && window.state.__tomaDeVoz;
    if (tomaDeVoz && ampCtx && tomaDeVoz.context === ampCtx) gain.connect(tomaDeVoz);
    return { ampCompartidoDeVoz, guitarAmpNodes, guitarVoiceDriveUsed };
  }
  /** FASE POR NOTA: el doble de la guitarra solista (segunda fuente desafinada y paneada). Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function dobleDeGuitarra(entrada) {
    let { guitarDoubleSource, guitarDoubleGain } = entrada;
    const { sampleCutoff, palmaSobreLaCuerda, velocity, otraToma, centsDeLaMuestra, guitarDoubleEnabled, isLeadGuitarVoice, sampleBuffer, rate, rateJitter, time, maqamCents, source, samplePeak, attack, sueloEnvolvente, sustainLevel, sampleDecay, endAt, sampleReleaseTail, releaseFloor, pan, guitarDoubleNodes, ampCompartidoDeVoz, ampCtx, guitarVoiceDriveUsed, reverbSendForAmp, trimPorVozPostAmp } = entrada;
    if (guitarDoubleEnabled && !isLeadGuitarVoice) {
      try {
        // 2ª toma: mismo buffer/offset/rate/loop que la principal, con micro-desafine.
        // DOS TOMAS DE VERDAD (2026-10-24, «las guitarras de rock suenan cutres»): el mismo buffer desafinado 6-10 c y a
        // ±0,5 es un coro, no un doble — medido en hard rock, correlación L/R 0,77-0,90 frente a 0,61-0,63 de las
        // referencias. Si la zona tiene otra grabación de la misma nota (Emily rr2), el doble es ESA: con su propia
        // afinación corregida, casi sin desafinar (la diferencia ya la pone la toma), abierto a ±0,85 y con 10-22 ms de
        // desfase, lo que separa dos pasadas de un guitarrista. Knob: window.GUITARRA_DOBLE_DE_OTRA_TOMA = false.
        const tomaReal = window.GUITARRA_DOBLE_DE_OTRA_TOMA !== false && otraToma && otraToma.buffer ? otraToma : null;
        const doubleSource = audioCtx.createBufferSource();
        doubleSource.buffer = tomaReal ? tomaReal.buffer : sampleBuffer;
        const ajusteDeAfinacionDeLaToma = tomaReal && window.AFINA_CADA_MUESTRA !== false
          ? Math.pow(2, ((Number(centsDeLaMuestra) || 0) - tomaReal.cents) / 1200) : 1;
        doubleSource.playbackRate.setValueAtTime(rate * (1 + rateJitter) * ajusteDeAfinacionDeLaToma, time);
        // Detune ±6-10 cents (signo aleatorio), SUMADO al maqamCents ya programado.
        const doubleDetuneCents = (tomaReal ? 1 + AzarDeAudio.tirar() * 2 : 6 + AzarDeAudio.tirar() * 4) * (AzarDeAudio.tirar() < 0.5 ? -1 : 1);
        doubleSource.detune.setValueAtTime((maqamCents || 0) + doubleDetuneCents, time);
        if (tomaReal) doubleSource.__retrasoDeLaToma = 0.010 + AzarDeAudio.tirar() * 0.012;
        if (source.loop && !tomaReal) {
          doubleSource.loop = true;
          doubleSource.loopStart = source.loopStart;
          doubleSource.loopEnd = source.loopEnd;
        }
        // Envolvente propia que CALCA la de la voz principal (mismo ataque/decay/release).
        const doubleGain = audioCtx.createGain();
        doubleGain.gain.setValueAtTime(0.0001, time);
        doubleGain.gain.exponentialRampToValueAtTime(samplePeak, time + attack);
        doubleGain.gain.exponentialRampToValueAtTime(Math.max(sueloEnvolvente, sustainLevel), time + attack + sampleDecay);
        doubleGain.gain.setValueAtTime(
          Math.max(sueloEnvolvente, sustainLevel),
          Math.max(time + attack + sampleDecay, endAt - sampleReleaseTail),
        );
        doubleGain.gain.exponentialRampToValueAtTime(releaseFloor, Math.max(time + attack + sampleDecay + 0.001, endAt - 0.003));
        doubleGain.gain.linearRampToValueAtTime(0, endAt);
        // Pan OPUESTO a la voz principal: ±0.5 (una toma L, otra R). Si la principal
        // está a la izquierda, el doblaje va a la derecha y viceversa → apertura real.
        const doublePan = audioCtx.createStereoPanner();
        const sidePolarity = (pan.pan.value <= 0) ? 1 : -1;
        doublePan.pan.value = clamp((tomaReal || /^metal$/.test(String(window.state?.autoComposerGenre || '')) ? 0.85 : 0.5) * sidePolarity, -1, 1);   // metal: tomas a los extremos (getAutoDjRolePan)
        if (window.SueltaDeCuerda) guitarDoubleNodes.push(window.SueltaDeCuerda.enchufarDoble({ contexto: audioCtx, fuente: doubleSource, ganancia: doubleGain, corte: sampleCutoff, tiempo: time, palma: palmaSobreLaCuerda, velocidad: Math.min(1, Number(velocity) || 0) })); else doubleSource.connect(doubleGain);
        doubleGain.connect(doublePan);
        // Mismo ampli que la principal → timbre gemelo. Con amp compartido, la 2ª toma
        // se enchufa a LA MISMA cadena de la pista (su pan opuesto va aguas arriba y
        // sobrevive: la cadena procesa estéreo por canal).
        guitarDoubleNodes.push(doubleGain, doublePan);
        if (ampCompartidoDeVoz) {
          doublePan.connect(ampCompartidoDeVoz.input);
        } else {
          const doubleAmpNodes = connectGuitarVoiceAmp(
            ampCtx, doublePan, guitarVoiceDriveUsed, instrumentOutSum || instrumentBus, reverbSendForAmp, trimPorVozPostAmp,
          );
          for (let di = 0; di < doubleAmpNodes.length; di += 1) guitarDoubleNodes.push(doubleAmpNodes[di]);
        }
        guitarDoubleSource = doubleSource;
        guitarDoubleGain = doubleGain;
      } catch (e) {
        // El doblaje es un extra: si algo falla, la voz principal sigue intacta.
        guitarDoubleSource = null;
      }
    }
    return { guitarDoubleSource, guitarDoubleGain };
  }
  /** FASE POR NOTA: el ligado de los bancos monofónicos (solista ligada, arco, bajo): la nota anterior cede a esta. Cuerpo movido tal cual (PLAN-DIEZ F9.4, 2026-10-17). */
  function ligadoMonofonico({ bancoMonofonico, esArcoFrotado, staccatoEscrito, esGuitarraSolistaLigada, pistaDelSolista, activeRealBank, time, ligadoDeArco, bancoDeBajoMonofonico, gain, source, endAt, midi, notasEnArcada, largoDeArcada, guitarDoubleGain, guitarDoubleSource }) {
    if ((bancoMonofonico || esGuitarraSolistaLigada) && window.SOLISTA_MONOFONICO !== false && pistaDelSolista) {
      const registro = (window.__vozSolista = window.__vozSolista || Object.create(null));
      const clave = `${pistaDelSolista}·${String(activeRealBank || '').toLowerCase()}`;
      const previa = registro[clave];
      // ARCO ≠ SOPLO (2026-09-02): el arco no cierra, lo releva la siguiente (ArcoDelViolin.relevoDeArco) y deja morir las
      // colas ya casi acabadas (< 120 ms de resto). Knob: window.SOLISTA_UMBRAL_COLA_ARCO_MS (def 120).
      const umbralColaSeg = esArcoFrotado
        ? Math.max(0, Number(window.SOLISTA_UMBRAL_COLA_ARCO_MS ?? 120)) / 1000
        : 0;
      if (previa && Number.isFinite(previa.inicio) && (time - previa.inicio) > 0.03
          && previa.fin > time + (ligadoDeArco ? 0 : umbralColaSeg)) {
        try {
          // Cierre corto pero no brusco: 45 ms es un final de nota creíble en un soplo y
          // no chasquea. La voz anterior se apaga justo cuando entra la nueva.
          const cierreTecho = (bancoDeBajoMonofonico || esGuitarraSolistaLigada)
            ? 0.06                                // la mano apaga la cuerda: ni tijera ni cola
            : 0.045;
          // EL FUELLE NO SE CORTA (2026-11-10, «la gaita sale cortada»): en la gaita la nota anterior aguanta mientras
          // entra la nueva (30 ms) y luego cede en 60: un cruce, no un cierre. Con el cierre de soplo, la anterior caía
          // 20 dB en 10 ms —rampa exponencial— antes de que la nueva hubiera subido: 17 dB de hueco en cada nota.
          const relevoDeFuelle = /(bagpipe|gaita)/.test(String(activeRealBank || '').toLowerCase()) && !staccatoEscrito;
          const esperaDelRelevo = relevoDeFuelle ? Math.min(0.03, Math.max(0, previa.fin - time - 0.02)) : 0;
          const cierre = relevoDeFuelle ? 0.06 : Math.min(cierreTecho, Math.max(0.012, (previa.fin - time) * 0.6));
          if (esArcoFrotado) window.ArcoDelViolin.relevoDeArco(previa, { tiempo: time, midiNuevo: midi, ligada: ligadoDeArco });
          else {
          // EL CHASQUIDO DEL BAJO (2026-09-26, oído: "el bajo a veces emite chasquidos cuando suenan las
          // notas"). El cierre arrancaba de `gain.value`, que es el volumen de AHORA, y lo aplicaba en `time`,
          // que va por delante (lookahead en directo; en el export el reloj ni se mueve): la envolvente de la
          // nota anterior ya iba por otro valor → escalón seco en cada nota que pisaba a otra. Medido con el
          // bajo solo en Node: pop 135 saltos en 40 s, rock 158; con BAJO_MONOFONICO=false, 12 y 3.
          // cancelAndHoldAtTime congela el valor que la envolvente tendrá DE VERDAD en `time` (mismo arreglo
          // que pump-sidechain.js). Sin él (Firefox), el comportamiento de antes.
          if (typeof previa.gain.gain.cancelAndHoldAtTime === 'function') {
            previa.gain.gain.cancelAndHoldAtTime(time + esperaDelRelevo);
          } else {
            previa.gain.gain.cancelScheduledValues(time + esperaDelRelevo);
            previa.gain.gain.setValueAtTime(Math.max(0.0001, previa.gain.gain.value), time + esperaDelRelevo);
          }
          if (relevoDeFuelle) previa.gain.gain.linearRampToValueAtTime(0.0001, time + esperaDelRelevo + cierre);   // lineal: la exponencial se hunde al principio
          else previa.gain.gain.exponentialRampToValueAtTime(0.0001, time + cierre);
          try { previa.source.stop(time + esperaDelRelevo + cierre + 0.01); } catch (e) { window.RedDeFallos?.avisar(e, "ya paró"); }
          if (window.GuitarraSolistaLigada) window.GuitarraSolistaLigada.apagarDoblaje(previa, time, cierre); // el doblaje L/R, con la principal
          }
          // Contador: sin esto el A/B es ciego. `estiradoStats` mide la duración
          // PROGRAMADA y el corte ocurre aquí, en la voz de audio, sin tocar ese número —
          // así que el A/B daba delta 0 y parecía que el arreglo no hacía nada. Lo que
          // demuestra que actúa es cuántas colas se cierran de verdad.
          // En consola: window.cortesSolistaStats()  ·  (true) reinicia.
          const cuenta = (window.__cortesSolista = window.__cortesSolista || Object.create(null));
          const claveCorte = `${String(state.autoComposerGenre || '?').toLowerCase()}·${pistaDelSolista}`;
          const filaCorte = (cuenta[claveCorte] = cuenta[claveCorte] || { cortes: 0, colaTotal: 0 });
          filaCorte.cortes += 1;
          filaCorte.colaTotal += Math.max(0, previa.fin - time);
        } catch (e) { window.RedDeFallos?.avisar(e, "si no se puede cortar, se deja sonar: nunca romper el disparo"); }
      }
      registro[clave] = { gain, source, inicio: time, fin: endAt, midi, staccatoEscrito, notasEnArcada, largoDeArcada, gainDoble: guitarDoubleGain, sourceDoble: guitarDoubleSource, acompanantes: previa && (time - previa.inicio) <= 0.03 ? [previa] : null };   // las voces de sección de la misma nota se apagan juntas
    }
  }
  /**
   * FASE POR NOTA: por dónde entra la lectura de la muestra. El arco corto se salta su swell, el ensemble entra por el
   * cuerpo y la nota ligada no repite el ataque. Cuerpo movido tal cual de reproducirVozSample (2026-11-18): no tira
   * azar ni crea nodos. Devuelve { offsetReproduccion, compensacionDeArranqueDb, esArcoConSwell }.
   */
  function entradaEnLaMuestra({ offset, activeRealBank, duration, options, sampleBuffer, maxStart, ligaConLaAnterior, ligaGuitarraSolista, bancoParaLigado }) {
    let offsetReproduccion = offset;
    // EL ARRANQUE REAL DEL ARCO (2026-11-13, el usuario: «no parece que se toquen con un arco»). Con el banco de timbre
    // (voz seca, antes del canal y la reverb): el violín de Iowa en crudo pasa por real ante el detector y nuestra voz
    // no; de todo el camino, lo único que lo mueve a la par en los dos detectores y los dos géneros es NO saltarse el
    // arranque de la muestra (celta −6,8/−6,4 → −5,7/−5,7). Los saltos se pusieron porque la nota corta no llegaba a
    // sonar (el arco de Iowa tarda 390 ms al 70 %): sin salto la escala rápida cae 5-6 dB. Así que en los bancos de arco
    // la nota corta entra por el principio, con su arranque de arco, y lo que se saltaba se devuelve en GANANCIA.
    // Rejilla 0-7 dB (violín celta y clásico): con 5 dB los CUATRO jueces mejoran a la par (celta: detectores −6,8/−6,4 →
    // −5,7/−5,7, bandas Medley 2,40 → 2,18 y producción 7,33 → 7,08 dB) y la escala rápida queda a −4,3 dB de las largas
    // (con salto, −3,7; sin compensar, −9,3). En clásico las corchetas ganan presencia (−7,3 → −3,3 dB).
    // APAGADO el mismo día (11-13): en el banco (frase fija) gana, pero en la CANCIÓN cada golpe de arco nuevo vuelve a
    // crecer desde el arranque lento de Iowa y el violín bombea: caída en el cambio de nota 9,0 dB (real 2-3; solo con el
    // mordisco, 3,8). Queda para medir con otra muestra de arranque rápido.
    const arranqueRealDelArco = false;
    const COMPENSA_ARRANQUE_DB = 5;
    let compensacionDeArranqueDb = 0;
    // Viola y contrabajo (2026-09-11, check:instrumentos): su arco tarda 170-190 ms en llegar a media
    // potencia (medido en FichasDeInstrumento, como el chelo) y no tenían el salto: la nota corta se iba antes
    // de que el arco mordiera.
    const esArcoConSwell = /(violin|fiddle|cello|viola|double-bass)/.test(String(activeRealBank || ""));
    // ENSEMBLE DE CUERDAS (VSCO, 2026-08-23): aun aplanadas, las tomas tardan 0,3-0,7 s en
    // abrirse (p90 720 ms) y keys/strings/pad les piden notas de 0,4-0,6 s en classical,
    // arabic, indian y acústico — "se estiran las notas": la nota acaba antes de que el
    // sample haya llegado. Notas < 0,8 s entran por el cuerpo (salto 0,25 s).
    const esEnsembleConSwell = /strings-ensemble/.test(String(activeRealBank || ""));
    if (esEnsembleConSwell && Number(duration) < 0.8) {
      const saltoEnsemble = Number.isFinite(Number(window.ENSEMBLE_SWELL_SKIP_SEC))
        ? Math.max(0, Number(window.ENSEMBLE_SWELL_SKIP_SEC)) : 0.25;
      const topeBufferEns = Math.max(0, (sampleBuffer.duration || 0) - 0.15);
      offsetReproduccion = Math.min(offset + saltoEnsemble, topeBufferEns);
    // (aquí estaba el salto de ataque del violín SOLISTA, retirado con su banco el
    // 2026-09-16: ahora hay un único violín y su salto sale del ataque medido, abajo)
    } else if (esArcoConSwell && Number(options.duracionDeAtaque ?? duration) < 0.5) {   // duracionDeAtaque: lo escrito, si el arco la alarga hasta la siguiente
      // EL UMBRAL DEJABA FUERA LA CORCHEA (2026-09-09, oído: "violines o violas de celta hay
      // veces que suenan extraños según la forma de tocar"). MEDIDO
      // (`node scripts/eval/celta-adornos-en-arco.js`): el sample de violín tarda 177 ms en
      // llegar al 70 % de su pico y el de cello 221 ms. La corchea de un reel a ~100 bpm dura
      // 300 ms EXACTOS — o sea, justo fuera del `< 0.3` de antes: más de la mitad de la nota
      // era swell de arco y solo el resto sonaba. Con la travesera (35 ms) o la gaita (30) no
      // pasa, y de ahí el "a veces": la paleta sortea violín 2 de cada 7 canciones.
      // Ahora el salto es PROPORCIONAL: completo por debajo de 0,25 s y desvaneciéndose hasta
      // 0,5 s, donde la arcada ya cabe entera y no se toca. Las notas largas siguen intactas,
      // que es donde el ataque de arco APORTA. Knob: BOWED_SWELL_SKIP_SEC (0 lo apaga).
      // EL SALTO SALE DE LA MEDIDA, NO DE UN NÚMERO FIJO (2026-09-16). El 0,16 s se calibró
      // con los bancos de entonces; hoy cada banco de arco tiene su ataque MEDIDO en la
      // ficha y son muy distintos: el violín de U Iowa tarda 390 ms en llegar al 70 % de su
      // pico, el cello 520 y el contrabajo 260. Con el salto fijo, media corchea de un reel
      // seguía siendo swell. Se salta el 80 % del ataque medido, con tope de 0,28 s para no
      // comerse el cambio de nota. El knob sigue mandando si alguien lo pone a mano.
      const materialArco = (window.FichasDeInstrumento && window.FichasDeInstrumento.MATERIAL)
        ? window.FichasDeInstrumento.MATERIAL[String(activeRealBank || '').toLowerCase()] : null;
      const ataqueMedidoArco = Number(materialArco && materialArco.ataque70) > 0
        ? Math.min(0.28, Number(materialArco.ataque70) / 1000 * 0.8)
        : 0.16;
      const saltoSwell = Number.isFinite(Number(window.BOWED_SWELL_SKIP_SEC))
        ? Math.max(0, Number(window.BOWED_SWELL_SKIP_SEC)) : ataqueMedidoArco;
      const proporcion = Math.max(0, Math.min(1, (0.5 - Number(options.duracionDeAtaque ?? duration)) / 0.25));
      const topeZona = (typeof maxStart === "number" && maxStart > 0) ? maxStart : Infinity;
      const topeBuffer = Math.max(0, (sampleBuffer.duration || 0) - 0.15);
      // La LIGADA no: va en el mismo golpe de arco que la anterior y entra por el cuerpo (con arranque, cada nota de un
      // reel volvía a crecer: caída en el cambio de nota 2,0 → 5,4 dB, real 2-3).
      if (arranqueRealDelArco && !ligaConLaAnterior) {
        compensacionDeArranqueDb = COMPENSA_ARRANQUE_DB * proporcion;
      } else offsetReproduccion = Math.min(offset + saltoSwell * proporcion, topeZona, topeBuffer);
    }
    // LIGADURA: entrar por el cuerpo de la muestra, no por su ataque. El salto sale de la
    // FICHA del banco (ataque70 medido, no adivinado) y se queda corto a propósito —
    // saltar de más se lleva por delante el cambio de nota y suena a órgano.
    // (El hammer-on de la guitarra solista entra igual: sin el chasquido de la púa, 16 ms de ficha.)
    if (ligaConLaAnterior || ligaGuitarraSolista) {
      const materialDelBanco = (window.FichasDeInstrumento && window.FichasDeInstrumento.MATERIAL)
        ? window.FichasDeInstrumento.MATERIAL[bancoParaLigado] : null;
      const ataqueMedidoSeg = Number(materialDelBanco && materialDelBanco.ataque70) > 0
        ? Number(materialDelBanco.ataque70) / 1000
        : 0.12;
      const saltoLigado = Math.min(
        Number.isFinite(Number(window.LEGATO_SALTO_MAX_SEG)) ? Math.max(0, Number(window.LEGATO_SALTO_MAX_SEG)) : 0.20,
        ataqueMedidoSeg * 0.8,
      );
      const topeZonaLig = (typeof maxStart === "number" && maxStart > 0) ? maxStart : Infinity;
      const topeBufferLig = Math.max(0, (sampleBuffer.duration || 0) - 0.15);
      offsetReproduccion = Math.min((offsetReproduccion || offset) + saltoLigado, topeZonaLig, topeBufferLig);
    }
    return { offsetReproduccion, compensacionDeArranqueDb, esArcoConSwell };
  }
  function reproducirVozSample(contexto) {
    const { midi, duration, options, targetMidi, noteNorm, maqamCents, stable,
    generoActual, generoDelInterprete, requestedTrackId, requestedInstrumentId, articulation, articulationCfg,
    activeRealBank, selectedPreset, selectedBank, bankProfile, hasCachedBank, cachedBankMap,
    loadedBank, isSupportPadVoice, trackPan, trackVolume, trackFilter, factoresDeEntrada } = contexto;
    // Render offline por trozos: el 1er paso de un trozo puede humanizarse ~1-2ms bajo
    // cero → setValueAtTime lanza RangeError y se pierde esa nota. En directo el tiempo
    // base es currentTime+lookahead (siempre ≥0), así que este clamp no cambia nada.
    const time = Math.max(0, Number(contexto.time) || 0);
    let velocity = contexto.velocity;   // el cuerpo la reasigna (compresión de velocity por timbre)
    // RIFF GRABADO (resampleo fase 1, 2026-08-28): en los géneros de riff hipnótico el
    // lead sustituye sus dados por un dado DETERMINISTA sembrado por (canción, nota,
    // posición en el compás): la misma micro-variación en la misma posición cada vuelta
    // — una grabación loopeada, no una metralleta ni una receta que se re-tira.
    const esGrabacionDeRiff = window.RiffGrabado && window.RiffGrabado.activo(requestedTrackId);
    const dadoDeRiff = esGrabacionDeRiff
      ? (sal) => window.RiffGrabado.dado(sal, midi, window.RiffGrabado.posEnCompas(time))
      : null;
    // Chivato de diagnóstico (activar: window.__traceVoices=true; leer: window.__voiceTrace)
    if (window.__traceVoices) {
      window.__voiceTrace = window.__voiceTrace || [];
      if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'sample', track: requestedTrackId, instr: requestedInstrumentId, banco: activeRealBank, preset: selectedPreset });
    }
    const realGuitarMode = activeRealBank === "guitar-electric"
      || activeRealBank === "guitar-electric-clean"
      || activeRealBank === "guitar-electric-jazz";
    // LA GUITARRA DEL ALMA SOBRE UNA BASE ELECTRÓNICA, CON PRESENCIA (2026-10-08, el usuario en techno +
    // flamenco: «no se oyen las guitarras» / «podían mejorar en sonido»). Medido en vivo dentro de su canal:
    // el rasgueo cae 26 dB de 250-800 Hz a 2-5 kHz y la falseta 21 (una flamenca real, 10-15), y en un A/B
    // alterno sobre el máster las guitarras aportaban +1,2 dB en medios y 0,0 en presencia. La cadena de
    // abajo se afinó el 07-18 para el flamenco DESNUDO (cuerpo +4,2 dB en 220, −2,6 en 3,1 kHz, techo ~5-6 kHz):
    // cálida sola, pero sobre el techno su cuerpo cae en la franja del bass_mid y le quitan justo la banda que
    // la haría oír. Aquí, solo cuando la española es la voz o el color de un alma sobre base electrónica:
    // cuerpo +1,5, presencia +3 dB en 3,2 kHz, techo a ~10 kHz, y la falseta (guitar-spanish, mismas
    // muestras) por la misma cadena. Knob: window.GUITARRA_DEL_ALMA_CON_PRESENCIA = false.
    const repartoDeLaGuitarra = (window.RepartoDePapeles && typeof window.RepartoDePapeles.actual === "function") ? window.RepartoDePapeles.actual() : null;
    const guitarraDelAlmaConPresencia = window.GUITARRA_DEL_ALMA_CON_PRESENCIA !== false
      && /^(guitar-flamenca|guitar-spanish)$/.test(String(activeRealBank || ""))
      && !!(repartoDeLaGuitarra && repartoDeLaGuitarra.activo)
      && typeof window.getGenreFamily === "function" && window.getGenreFamily(repartoDeLaGuitarra.base) === "electronic";
    const isFlamencoGuitarSample = activeRealBank === "guitar-flamenca" || (guitarraDelAlmaConPresencia && activeRealBank === "guitar-spanish");
    // Las dos Karoryfer (black = `guitar-electric`, green = `guitar-electric-clean`) son
    // LIMPIAS y necesitan el ampli por voz, que les da el crunch del género. La JAZZ trae
    // el amp valvular cálido GRABADO en el sample → tampoco pasa por el ampli por voz.
    // (Hasta el 2026-08-04 `guitar-electric` era la FreePats *distorted* y por eso quedaba
    // fuera; ver el bloque de wantVoiceAmp, donde esa exclusión sobrevivió al cambio.)
    const isCleanElectric = activeRealBank === "guitar-electric-clean";
    // NUEVO: Usar el sample map del caché si el banco no es el principal
    let effectiveSampleMap = (hasCachedBank && activeRealBank !== loadedBank) ? cachedBankMap : instrumentSampleMap;
    const sampleGenreLower = String((typeof state !== 'undefined' && state.autoComposerGenre) || '').toLowerCase();
    const sampleBankLower = String(activeRealBank || '').toLowerCase();
    // ARTICULACIÓN POR DURACIÓN (trompeta): el banco 'trumpet' es SUSVIB (sustain
    // con vibrato grabado) — recortado a nota corta da el "cuac de pato" (ataque
    // lento + vibrato truncado). Para notas cortas se usa el banco hermano
    // 'trumpet-stac' (VSCO stac, ataque seco) si está cacheado; si aún no, se
    // precarga lazy y mientras tanto sigue el susvib (sin silencio). Umbral y
    // opt-out en vivo: window.TRUMPET_STAC_MAX_DUR (def 0.4s) / =0 para desactivar.
    const stacMaxDurBase = Number.isFinite(Number(window.TRUMPET_STAC_MAX_DUR))
      ? Number(window.TRUMPET_STAC_MAX_DUR) : 0.4;
    // SALSA/LATIN (07-24, "los metales siguen pato en latin"): la trompeta de salsa/latin es
    // BRILLANTE y PUNCHY (stabs de mambo), NO lírica. Con el umbral 0.4s, sus notas cortas-medias
    // caían al SUSVIB (sustain + vibrato grabado) = el "cuac de pato". Ampliamos el rango de stac
    // (ataque seco, VSCO) para esos géneros → casi toda la trompeta usa el banco punchy, sin cuac.
    // Las notas MUY largas (>0.85s, raras en salsa) siguen en susvib para conservar el vibrato.
    // LA LISTA SE QUEDABA CORTA (2026-08-31, del barrido tras el bajo de ska). DOCE géneros
    // usan trompeta y sólo TRES de ellos estaban aquí: los otros nueve caían al susvib y por
    // tanto al "cuac". Se añaden los que tocan STABS cortos, que es donde el ataque seco es
    // el idioma:
    //   · balkan/balkanbeats — la fanfarria de metales: notas cortísimas y rapidísimas. Es
    //     el caso más flagrante de todos, y el que peor suena con vibrato grabado encima.
    //   · funk y reggae — la sección de vientos existe para picar, no para cantar.
    //   · fusion — sus caras cine/funk usan el metal como golpe rítmico.
    // Se dejan FUERA a propósito: jazz (tiene su doma anti-bocina propia y quiere el
    // vibrato), gypsyswing (manouche: la trompeta canta) y bossanova/world/reggaeton, donde
    // la nota larga es el gesto. `mambo` y `cumbia` se conservan aunque no sean géneros del
    // catálogo: no estorban y documentan la intención.
    const esTrompetaSalsaLatin = /^(salsa|latin|mambo|cumbia|ska|balkan|balkanbeats|funk|reggae|fusion)$/.test(sampleGenreLower);
    const stacMaxDur = esTrompetaSalsaLatin ? Math.max(stacMaxDurBase, 0.85) : stacMaxDurBase;
    let bancoDeLaZona = activeRealBank;
    if (sampleBankLower === 'trumpet' && stacMaxDur > 0 && Number(duration) > 0 && Number(duration) <= stacMaxDur
        && typeof getCachedBankSampleMap === 'function') {
      // STABS f/ff DE PHILHARMONIA primero (2026-08-23, "trompetas cansadas"): tomas de
      // 0,25 s a forte/fortissimo, 35 notas, con el filo del metal que sopla con ganas.
      // El VSCO (11 notas, mf) queda de reserva.
      const stabPhilMap = getCachedBankSampleMap('trumpet-stab-phil');
      const hayStabs = !!(stabPhilMap && stabPhilMap.length);
      const stacMap = hayStabs ? stabPhilMap : getCachedBankSampleMap('trumpet-stac');
      if (stacMap && stacMap.length) {
        effectiveSampleMap = stacMap;
        // LA ZONA SE ELIGE EN EL BANCO PICADO (2026-11-01). Cambiar solo el mapa no llegaba a nada: la zona se seguía
        // eligiendo en `trumpet`, sobrescribía el buffer y las notas cortas sonaban con el susvib, el «cuac» que esta
        // rama existe para quitar. La voz sigue siendo la trompeta en todo lo demás (ganancia, cadena, gestos).
        bancoDeLaZona = hayStabs ? 'trumpet-stab-phil' : 'trumpet-stac';
      } else if (typeof preloadInstrumentBanks === 'function' && !triggerInstrumentOneShotAt._trumpetStacPreload) {
        triggerInstrumentOneShotAt._trumpetStacPreload = true;
        try { preloadInstrumentBanks(['trumpet-stab-phil', 'trumpet-stac']); } catch (e) { window.RedDeFallos?.avisar(e, 'preloadInstrumentBanks'); }
      }
    }
    let sampleBuffer = effectiveSampleMap.length > 0 ? effectiveSampleMap[0].buffer : instrumentSampleBuffer;
    const isJazzTrumpetSample = sampleGenreLower === 'jazz'
      && /(trumpet|cornet|flugelhorn|fluegelhorn|horn|brass)/.test(sampleBankLower);
    // La TROMPETA REAL (U Iowa) suena a trompeta SIN la saturación brass sintética
    // (waveshaper drive 2.1 + EQ 420Hz), que le daba el "pato/moscardón". Igual que el
    // sax (que es limpio porque ni pasa por ahí), la dejamos LIMPIA en TODOS los géneros
    // (antes solo en jazz). El cornetín/fliscorno reales, igual.
    const isRealTrumpetSample = /(trumpet|cornet|flugelhorn|fluegelhorn|trombone)/.test(sampleBankLower);
    // SECCIÓN DE INSTRUMENTOS (07-24, "las trompetas/violines suenan lánguidos/artificiales"):
    // un viento o una cuerda = UN sample al unísono suena a "solista de pega". En la vida real
    // esos géneros llevan una SECCIÓN (2-3 metales; o los violines I/II de la orquesta): cada
    // músico afina y ataca un pelín distinto → el "aire" y el cuerpo que un sample solo nunca
    // tiene. Apilamos 1-2 voces EXTRA de la misma nota con el ataque desfasado unos ms y ganancia
    // por debajo del lead; la desafinación entre voces sale del rateJitter por-nota (~línea 564)
    // + un empujón de detune garantizado (abajo). Solo DESKTOP: el móvil ya va justo de voces.
    //
    // METALES: géneros de sección (salsa/latin/ska/funk…), NO jazz (lead = SOLISTA). La última
    //   voz dobla a la OCTAVA abajo (doblaje de trombón, gordo e idiomático).
    // CUERDAS: SOLO donde la sección de cuerda es idiomática (orquestal/clásica/balada). NUNCA en
    //   los géneros de VIOLÍN SOLISTA (celta/gypsy/folk/étnicos = un fiddle, un músico) ni en el
    //   banco strings-ensemble (ya es una sección grabada → sectionar = barro). Sin octava
    //   (violines I/II van al unísono, no a la octava) y con detune algo más ancho (coro de cuerda).
    // Knobs: BRASS_SECTION=false, STRING_SECTION=false, BRASS_SECTION_VOICES, BRASS_SECTION_OCTAVE.
    const esVientoDeSeccion = /(trumpet|cornet|flugelhorn|fluegelhorn|trombone|brass|sax|saxo)/.test(sampleBankLower);
    const esCuerdaDeSeccion = /(violin|viola|cello)/.test(sampleBankLower) && !/ensemble/.test(sampleBankLower);
    // Géneros con sección de metal de APOYO. Quitados soul/funk (07-24, "soul horrible"): su metal
    // LÍDER es un SOLISTA y el de apoyo es pequeño → sectionarlo sonaba a coro desafinado, no a banda.
    const generosDeSeccionMetal = new Set(['salsa', 'latin', 'mambo', 'cumbia', 'ska', 'rocksteady', 'disco', 'afrobeats', 'reggae']);
    // Géneros donde el LEAD de metal ES una sección (gran brass latino: trompetas al unísono llevan la
    // melodía). En el RESTO, el metal líder es un SOLISTA (soul/funk/jazz/reggae) y NO se debe triplicar
    // en coro — igual que el fiddle o el lead de jazz. El brass de APOYO (track no-lead) sí se sectiona.
    const generosLeadEsSeccion = new Set(['salsa', 'latin', 'mambo', 'cumbia']);
    const esVozLeadSolista = /(lead|solo|melody)/.test(String(requestedTrackId || ''));
    const leadSolistaNoSecciona = esVozLeadSolista && !generosLeadEsSeccion.has(sampleGenreLower);
    const generosSoloFiddle = new Set(['celta', 'celtic', 'folk', 'bluegrass', 'gypsyswing', 'arabic', 'indian', 'asiandub', 'flamenco', 'country', 'world']);
    // FUSIÓN (2026-08-28, "los violines aún andan justos", tras arreglar respiración,
    // articulación y motivo sin que dejara de oírse fino). La causa era ésta: fusión no
    // estaba aquí, así que su violín sonaba LITERALMENTE SOLO — un instrumento, una voz,
    // sin el unísono que da cuerpo. "Pocos y finos" era descripción exacta, no impresión.
    // Y es lo idiomático del género: sus caras de cuerda son el art-pop islandés de finales de los 90
    // (octeto islandés sobre beats) y el neoclásico electrónico — secciones, no un solista de
    // taberna. Los géneros de fiddle (celta, gypsy, árabe…) siguen fuera a propósito:
    // ahí un violín ES un músico y multiplicarlo sonaría a coro desafinado.
    const generosDeSeccionCuerda = new Set(['classical', 'orchestral', 'ambient', 'tango', 'bolero', 'ballad', 'fusion']);
    const enMovilParaSeccion = window.__NGM_REAL_MOBILE === true || window.HONEST_MOBILE_MODE === true || window.AUDIO_ENGINE_ULTRALITE === true;
    const haceSeccionMetal = esVientoDeSeccion
      && generosDeSeccionMetal.has(sampleGenreLower) && !leadSolistaNoSecciona;
    // LA SECCIÓN ES DE LA PISTA DE CUERDA, NO DE CUALQUIERA QUE COJA UN VIOLÍN
    // (2026-08-28, cazado con quienSono en fusión: `brass` —declarado trumpet— sonaba con
    // el banco `violin` por cruce de timbres, y al haber entrado fusión en la lista de
    // sección se triplicaba al unísono: tres violines en la MISMA nota exacta y a triple
    // volumen. Era la mitad de "hay pistas muy altas y otras muy bajas").
    // La condición correcta no es "¿el banco es de cuerda?" sino "¿esta PISTA es la cuerda
    // del arreglo?". Una pista de metales que acaba con un violín por un cruce es justo el
    // caso en que multiplicarla no tiene sentido: nadie decidió que ahí hubiera sección.
    const pistaEsDeCuerda = /(string|violin|viola|cello|lead|solo|melody)/.test(String(requestedTrackId || '').toLowerCase());
    const haceSeccionCuerda = esCuerdaDeSeccion
      && pistaEsDeCuerda
      && !generosSoloFiddle.has(sampleGenreLower) && generosDeSeccionCuerda.has(sampleGenreLower);
    // EL VIOLÍN SOLISTA, QUE SE QUEDÓ SIN NOMBRE (2026-11-01). Arcadas, monofonía y cierre de arco miraban `violin-lead`,
    // un banco retirado el 09-16: desde entonces el solista dejó de ser una sola voz (cada nota sonaba sobre la cola de
    // la anterior) y perdió las arcadas que escribe el idioma celta. Banco `violin` hay uno para todo, así que quien es
    // solista lo dice el PAPEL: una pista de lead sin sección. Los atriles y el fiddle de apoyo siguen polifónicos: tocan
    // dobles cuerdas y acordes, y cortarlos sería un error de otra clase.
    const esArcoSolista = /^(violin|fiddle)$/.test(sampleBankLower)
      && /(lead|solo|melody|fiddle|instrument)/.test(String(requestedTrackId || '').toLowerCase())
      && !haceSeccionCuerda && !isSupportPadVoice;
    const esArcoDeLinea = esArcoSolista || (haceSeccionCuerda && !isSupportPadVoice && window.ArcoDelViolin.seccionCantaLaLinea(sampleBankLower, sampleGenreLower, requestedTrackId));
    seccionQueDoblaLaVoz({ haceSeccionMetal, haceSeccionCuerda, options, enMovilParaSeccion, isSupportPadVoice, midi, time, duration, velocity });
    if (isJazzTrumpetSample) {
      // El banco tiene capas mf/ff. En jazz, usar ff demasiado a menudo da "bocina"
      // nasal; forzamos la mayoria de notas a mf y dejamos los acentos para el volumen.
      velocity = Math.min(Number(velocity) || 0.72, stable ? 0.74 : (0.66 + AzarDeAudio.tirar() * 0.12));
    }
    // FIX: Usar rootMidi del banco cacheado cuando corresponde (evita desafinación entre tracks)
    let rootMidi = (hasCachedBank && activeRealBank !== loadedBank && typeof getCachedBankRootMidi === "function")
      ? getCachedBankRootMidi(activeRealBank)
      : (Number(state.instrumentSampleRootMidi) || 60);
    let zoneMin = rootMidi;
    let zoneMax = rootMidi;
    let zonePlayStartSec = 0;
    let zonePlayEndSec = sampleBuffer ? sampleBuffer.duration : 0;
    // Loop points horneados de la capa elegida (NaN = no hay; se usa la heurística de abajo).
    let zoneLoopStartSec = NaN;
    let zoneLoopEndSec = NaN;
    let pickedLayerName = "";
    // Compensación de nivel del ARCHIVO concreto que va a sonar (manifest → zona/capa). Ver
    // sampler-bank-loading.js: corrige las muestras que la grabación dejó fuera de nivel
    // respecto a sus vecinas, sin mover el resto del banco. 1 = la inmensa mayoría.
    let trimDeMuestra = 1;
    let centsDeLaMuestra = 0, brilloDeLaMuestra = 0, centsDeAtaqueDeLaMuestra = null;
    let otraToma = null, sueltasDeLaZona = null;
    ({ pickedLayerName, trimDeMuestra, sampleBuffer, zoneMin, zoneMax, zonePlayStartSec, zonePlayEndSec, zoneLoopStartSec, zoneLoopEndSec, rootMidi, centsDeLaMuestra, centsDeAtaqueDeLaMuestra, brilloDeLaMuestra, otraToma, sueltasDeLaZona } = elegirCapaYZonaDeLaMuestra({ effectiveSampleMap, options, velocity, isJazzTrumpetSample, activeRealBank, bancoDeLaZona, hasCachedBank, loadedBank, targetMidi, dadoDeRiff, sampleBuffer, rootMidi, zoneMax, zoneMin, pickedLayerName, trimDeMuestra, zonePlayStartSec, zonePlayEndSec, zoneLoopStartSec, zoneLoopEndSec }));
    // Las tomas picadas son 3,7 dB más fuertes que el susvib en sus primeros 300 ms (medido en las muestras del
    // manifest, zona 60-79: −15,9 contra −19,6 dB de la capa media). Sin esto cada nota corta saltaría sobre la frase.
    if (bancoDeLaZona !== activeRealBank) trimDeMuestra *= 0.65;
    let semitones = targetMidi - rootMidi;
    // B#4 — PLEGADO DE OCTAVA EN EL BORDE DEL REGISTRO: sin muestra cercana (cello/oud/ney en sus
    // notas más agudas, donde el manifest no llega), estirar +8..+12 st da "chipmunk/fino/desafinado".
    // Plegar octavas mantiene la CLASE de altura y el timbre real del sample en vez de estirarlo hasta
    // 3 octavas. Solo se activa en esos bordes: los instrumentos densamente sampleados nunca llegan
    // aquí (semitones ya es ~0-1). Umbral una quinta (7 st).
    while (semitones > 7) semitones -= 12;
      while (semitones < -7) semitones += 12;
    // La grabación que se desvía de su nota (centsDeAfinacion del manifest, ver sampler-bank-loading) se
    // devuelve a su sitio aquí, donde se decide la velocidad de lectura. Knob: window.AFINA_CADA_MUESTRA = false.
    const correccionDeAfinacion = window.AFINA_CADA_MUESTRA === false ? 0 : (Number(centsDeLaMuestra) || 0) / 100;
    const rate = Math.max(0.125, Math.min(8, 2 ** ((semitones - correccionDeAfinacion) / 12)));
    // CHIVATO "¿quién sonó?": anillo con los últimos disparos de sample para cazar
    // "de vez en cuando una nota suena mal" sin adivinar el archivo culpable.
    // Al oír la nota mala: quienSono() en la consola → últimos 12s, más reciente
    // primero, con el wav exacto y los semitonos de estiramiento. Opt-out:
    // window.SAMPLE_TRIGGER_TRACE = false (coste: un push por nota).
    // La entrada se guarda con nombre: los motivos de "nota estirada" (bucle, deslizamiento, cola…) se deciden más
    // abajo y se anotan en ella justo antes de arrancar la fuente (ver src/debug/cazador-de-estiradas.js).
    let entradaDelAnillo = null;
    if (window.SAMPLE_TRIGGER_TRACE !== false) {
      const traceRing = window.__sampleTriggerLog || (window.__sampleTriggerLog = []);
      entradaDelAnillo = {
        t: audioCtx.currentTime,
        // TIEMPO DE LA NOTA (2026-09-11, usuario: "el violín y el arpa es como que quieren tocar muy rápido… ¿los
        // relojes?"). `t` es cuándo se programó; `tiempoNota`, cuándo sonará. Con el paso vivo, CazadorDeEstiradas.tiempos mide
        // si los intervalos caen en la rejilla y cuánto se desplazó la nota a propósito (desfaseRejillaMs).
        tiempoNota: Number(time),
        pasoSeg: (typeof window.stepDuration === "function") ? Number(window.stepDuration()) : null,
        desfaseRejillaMs: Number.isFinite(Number(options && options.desfaseRejillaMs)) ? Number(options.desfaseRejillaMs) : null,
        componentesTiempoMs: (options && options.componentesTiempoMs && typeof options.componentesTiempoMs === "object") ? options.componentesTiempoMs : null,
        bank: String(bancoDeLaZona || loadedBank || state.instrumentSamplerBank || ""),
        notaPedida: targetMidi,
        zona: rootMidi,
        semitonos: semitones,
        wav: (typeof pickedLayerName === "string" && pickedLayerName) || "",
        // track + ruta (2026-07-11, auditoría del bajo): sin el track no se puede
        // atribuir "esto era el bajo"; lo consumen quienSono() y auditBass().
        track: String(requestedTrackId || ""),
        ruta: "sample",
        // LAS DOS VELOCITIES (2026-08-04, "el bajo todo en ff"): `layerVel` es la de
        // ARTICULACIÓN, la que eligió la capa pp/mf/ff; `vel` es la de NIVEL. Divergen a
        // propósito (LAYER_VEL_DECOUPLE compensa el arco de loudness), y cuando una capa
        // sale "mal" la pregunta es siempre cuál de las dos llegó inflada — sin verlas en
        // el instante del disparo, cada hipótesis cuesta una regeneración de snapshot.
        layerVel: Math.round((Number.isFinite(options.layerVelocity) ? options.layerVelocity : Number(velocity)) * 100) / 100,
        vel: Math.round(Number(velocity) * 100) / 100,
      };
      traceRing.push(entradaDelAnillo);
      if (traceRing.length > 400) traceRing.splice(0, traceRing.length - 200);
    }
    // GRAIN del banco RESUELTO de esta pista, no del global state.instrumentSampleGrain:
    // ese global lo pisa cualquier sistema que comitee otro banco al slot compartido
    // (rhodes↔sax flapean), y grain controla el cutoff/brillo y el sustain de la nota →
    // si se cogía del global, el sax/bajo "perdía brillo y subía/bajaba" según qué banco
    // se hubiera comiteado por última vez. Con el banco cacheado de la pista, es estable.
    const resolvedGrain = (hasCachedBank && activeRealBank !== loadedBank && typeof getCachedBankGrain === "function")
      ? getCachedBankGrain(activeRealBank)
      : null;
    const grain = Math.max(0, Math.min(1, Number.isFinite(resolvedGrain) ? resolvedGrain : (Number(state.instrumentSampleGrain) || 0)));
    const humanize = Math.max(0, Math.min(1, Number(state.instrumentSampleHumanize) || 0));
    const lengthBias = Math.max(0, Math.min(1, Number(state.instrumentSampleLength) || 0));
    const punch = Math.max(0, Math.min(1, Number(state.instrumentSamplePunch) || 0));
    // Aumentado mínimo de 0.08 a 0.25 para samples más largos y distinguibles
    const windowSec = Math.max(0.25, Math.min(1.2, duration * (0.8 + grain * 0.6) * (0.9 + lengthBias * 0.5)));
    // Guard: sampleBuffer.duration debe ser finito y > 0 para evitar NaN downstream
    const bufferDuration = Number(sampleBuffer?.duration);
    if (!Number.isFinite(bufferDuration) || bufferDuration <= 0.02) {
      activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
      return;
    }
    const safeZoneStart = clamp(Number(zonePlayStartSec) || 0, 0, Math.max(0, bufferDuration - 0.02));
    const safeZoneEnd = clamp(Number(zonePlayEndSec) || bufferDuration, safeZoneStart + 0.02, bufferDuration);
    const maxStart = Math.max(safeZoneStart, safeZoneEnd - windowSec);
    const hasRangeZone = zoneMax > zoneMin;
    const rangeProgress = hasRangeZone ? clamp((midi - zoneMin) / Math.max(1, zoneMax - zoneMin), 0, 1) : 0.5;
    const rangeSpan = Math.max(0, maxStart - safeZoneStart);
    const rangeBaseOffset = safeZoneStart + (rangeSpan * rangeProgress);
    const rangeJitter = rangeSpan * (stable ? 0.01 : (0.03 + humanize * 0.07));
    // LA NOTA EMPIEZA DONDE EMPIEZA LA NOTA (2026-08-16, medido con `npm run eval:samplecorto`).
    // Esta rama paseaba el punto de entrada por TODO el buffer con Math.random cuando la voz
    // no venía marcada como `stable`: la nota arrancaba en un instante cualquiera del sample,
    // saltándose el ataque. Medido en rock: el 9 % de las voces entraba con un offset MEDIO de
    // 3,1 segundos — o sea, por el final de la cola, sin pulsación y casi sin material, lo que
    // además alimentaba el 3 % de notas que se quedaban sin audio.
    //   El paseo tenía sentido cuando se suponía que una zona podía ser un tramo dentro de un
    // fichero multinota, pero eso hoy no existe: NINGÚN manifest declara playStartSec/playEndSec,
    // así que la zona es siempre el buffer entero, y una nota grabada empieza en su ataque.
    // Es el mismo síntoma que ya se oyó y se describió por separado varias veces —"suena a
    // entrada rara de la nota", "notas cortadas", "como sin curar"— porque afecta a cualquier
    // banco con transitorio, no a un instrumento concreto.
    //   La variedad NO se pierde: la micro-variación de ataque que un intérprete sí produce
    // (0-5 ms) se aplica unas líneas más abajo en `esMelodicoRR`, que es la escala correcta.
    // Knob para recuperar el comportamiento anterior: window.SAMPLE_ENTRADA_ALEATORIA = true.
    // La rama de RANGO era todavía peor que el paseo aleatorio, y es la que de verdad sonaba:
    // mapeaba la ALTURA de la nota dentro de su zona a una POSICIÓN TEMPORAL dentro del
    // fichero (rangeProgress), o sea que cuanto más aguda la nota, más tarde entraba en el
    // sample. Eso solo tendría sentido si el fichero fuese un barrido de varias notas
    // grabadas en secuencia; son notas sueltas de 6-8 segundos. Volcado en rock:
    //   rhodes  zona 59-61, buffer 8 s, nota en el tope → entra en el segundo 7,65 de 8
    //   bass-electric zona 33-35, buffer 6 s, nota en el tope → entra en el 5,42
    // La nota más aguda de cada zona entraba por el final de la cola: sin ataque y casi sin
    // material. Encaja con "el bajo a veces se salta notas o se atasca" —una nota de bajo que
    // arranca a 5,4 s de un buffer de 6 s suena justo así— y con los "cortado / entrada rara"
    // que se han oído en rhodes, oud, qanun y trombón: no era cada instrumento por su lado,
    // era esta línea, común a todos los bancos con zonas de rango.
    const paseoPorElBuffer = window.SAMPLE_ENTRADA_ALEATORIA === true;
    const offset = paseoPorElBuffer
      ? (hasRangeZone
        ? Math.max(safeZoneStart, Math.min(maxStart, rangeBaseOffset + (AzarDeAudio.tirar() * 2 - 1) * rangeJitter))
        : (stable ? safeZoneStart : Math.max(safeZoneStart, Math.min(maxStart, safeZoneStart + AzarDeAudio.tirar() * Math.max(0, rangeSpan)))))
      : safeZoneStart;
    // ARCO CON SWELL (violin/fiddle/cello): los WAV tardan 45-400 ms en llegar a
    // media potencia (medido en violin-split) — a velocidad de reel las corcheas
    // se cortaban ANTES de sonar ("el violinista está aprendiendo a tocar"). Las
    // notas CORTAS entran por el CUERPO del sample (saltan el swell del arco);
    // las largas conservan la arcada natural. El ramp de ataque del envelope
    // evita el click. Knob: window.BOWED_SWELL_SKIP_SEC (def 0.16; 0 apaga).
    // ===== LIGADO DE SAMPLER (2026-09-16) =====================================
    // Lo que hacía falta para que una melodía suene LIGADA y no como notas sueltas
    // disparadas seguidas. Existía media pieza —`ARCO_LIGADO`, solo para violín y fiddle,
    // que suavizaba la ENVOLVENTE— pero le faltaba la mitad que más se oye: la MUESTRA
    // seguía entrando por su ataque. Con la cuerda y la trompa de U Iowa eso son 160-320 ms
    // de arco mordiendo o de aire entrando EN CADA NOTA de una frase ligada, que es
    // justo lo que un intérprete no hace: el arco no vuelve a atacar dentro de la arcada,
    // ni el saxofonista vuelve a soplar desde cero dentro de una ligadura.
    //
    // Tres cosas, y ninguna necesita samples nuevos (no existe legato muestreado en
    // ninguna biblioteca libre):
    //   1. ENTRAR POR EL CUERPO: saltarse el ataque de la muestra, como ya se hace en las
    //      notas cortas de arco, pero por LIGADURA en vez de por duración.
    //   2. ATAQUE SUAVE de la envolvente (lo que ya hacía ARCO_LIGADO).
    //   3. DESLIZAR la afinación en los intervalos pequeños: en una cuerda frotada el dedo
    //      se mueve, no salta, y eso es lo que el oído lee como ligado.
    // Se aplica a bancos SOSTENIDOS (arco, viento, metal): en un pulsado —guitarra, arpa,
    // kalimba— cada nota ES un ataque nuevo y ligarla sería mentira.
    // Knob: window.LEGATO_SAMPLER = false lo apaga entero.
    // Con el banco de la ZONA: una nota picada no se liga ni entra por el cuerpo, se comería justo el golpe.
    const bancoParaLigado = String(bancoDeLaZona || '').toLowerCase();
    const esBancoSostenido = /(violin|fiddle|viola|cello|double-bass|contrabass|sax|clarinet|oboe|bassoon|flute|recorder|panflute|trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|erhu|ney|nay|kawala|duduk|bagpipe|gaita|accordion|harmonium|organ)/.test(bancoParaLigado)
      && !/(pizz|spic|stac|stab|pluck|guitar|harp|kalimba|marimba|xylo|vibra|bell|psaltery|qanun|saz|oud|banjo|ukulele)/.test(bancoParaLigado);
    // SOLO EN PISTAS DE UNA VOZ. Una pista de ACORDES no tiene "nota anterior": tiene tres
    // sonando a la vez, y la última registrada es una cualquiera. Ligar ahí une notas de
    // acordes distintos, y con el deslizamiento de altura eso es una sirena. Medido: en
    // orchestral el cello va en la pista `strings` (sección, acordes) y se ligaba el 21 %
    // de sus notas — todas ellas mentira.
    const pistaDeLigado = String((options && options.trackId) || '').toLowerCase();
    const esPistaDeUnaVoz = !!pistaDeLigado
      && !/(pad|chord|keys|strings|texture|cama|stab|arp|comp)/.test(pistaDeLigado);
    const claveDeLigado = `${pistaDeLigado}·${bancoParaLigado}`;
    // DOS REGISTROS, y hacen falta los dos. `__vozSolista` solo existe para los bancos
    // MONOFÓNICOS (vientos, metales, violín solista, bajo) porque su trabajo es CORTAR la
    // voz anterior — y un cello o una viola no son monofónicos: tocan acordes en strings y
    // pad. Así que el ligado lleva su propio registro, que no corta nada: solo apunta cuál
    // fue la última nota de esa pista con ese banco.
    const vozLigadaPrevia = (window.__vozSolista || {})[claveDeLigado]
      || (window.__ultimaNotaLigada || {})[claveDeLigado];
    // La nota LIGA si la anterior de la misma pista y el mismo banco aún no había acabado
    // (o acaba de acabar) y es una nota DISTINTA: repetir la misma altura es re-atacar,
    // no ligar. Y solo en notas de frase, no en redondas: una nota larga merece su ataque.
    const ligaConLaAnterior = window.LEGATO_SAMPLER !== false && esBancoSostenido && esPistaDeUnaVoz
      && vozLigadaPrevia && Number.isFinite(vozLigadaPrevia.inicio)
      && (time - vozLigadaPrevia.inicio) > 0.03
      && vozLigadaPrevia.fin >= time - 0.06
      && vozLigadaPrevia.midi !== midi
      // MISMO CONTEXTO DE AUDIO. El registro vive en `window` y el export offline arranca
      // su reloj casi en cero: sin esto, la última nota del DIRECTO podría "ligar" con la
      // primera del render, que son dos mundos distintos. Las entradas viejas (las que
      // deja `__vozSolista`) no traen contexto y se aceptan como antes.
      && (!vozLigadaPrevia.ctx || vozLigadaPrevia.ctx === audioCtx)
      && (Number(duration) || 0) <= (Number(window.LEGATO_DURACION_MAX_SEG) || 0.9);

    // HAMMER-ON / PULL-OFF de la guitarra solista (2026-10-06): entra sin púa sobre la cuerda que suena.
    // Quién, cuándo y cuántas: guitarra-solista-ligada.js.
    const ligaGuitarraSolista = !!window.GuitarraSolistaLigada && window.GuitarraSolistaLigada.ligaConHammerOn({
      vozPrevia: (window.__vozSolista || {})[claveDeLigado], midi, time, pista: pistaDeLigado, banco: bancoParaLigado, slideFromMidi: options && options.slideFromMidi,
    });
    const entradaDeLaNota = entradaEnLaMuestra({ offset, activeRealBank, duration, options, sampleBuffer, maxStart, ligaConLaAnterior, ligaGuitarraSolista, bancoParaLigado });
    let offsetReproduccion = entradaDeLaNota.offsetReproduccion;
    const { compensacionDeArranqueDb, esArcoConSwell } = entradaDeLaNota;
    const source = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    const pan = audioCtx.createStereoPanner();
    const lfoOsc = audioCtx.createOscillator();
    const lfoDepth = audioCtx.createGain();
    source.buffer = sampleBuffer;
    const rateJitter = stable ? 0 : ((dadoDeRiff ? dadoDeRiff(2) : AzarDeAudio.tirar()) * 2 - 1) * humanize * 0.02;
    // ROUND-ROBIN SINTÉTICO (oído 07-23 "aún suena artificial y postizo"): la ruta de clips del
    // AutoDJ pasa stable:true → TODA la humanización por nota se apagaba: cada nota disparaba la
    // muestra EXACTA con la afinación EXACTA = la huella de metralleta del sampler (dos notas
    // iguales = clones perfectos, cosa que un intérprete jamás produce). Micro-variación por nota
    // para muestras MELÓDICAS también en la ruta estable: ±5 cents de afinación + 0-5 ms de
    // offset de ataque (el transitorio de la pulsación varía, como round-robins reales). Batería
    // y bajo excluidos (deben ir clavados al pocket). Knob: window.SAMPLE_ROUND_ROBIN = false.
    const esMelodicoRR = window.SAMPLE_ROUND_ROBIN !== false
      && !/(kick|snare|hat|clap|perc|drum|tom|cymbal)/.test(String(activeRealBank || ''))
      && !/(^|[-_])bass|sub|808/.test(String(activeRealBank || ''));
    const microVarRate = esMelodicoRR ? ((dadoDeRiff ? dadoDeRiff(3) : AzarDeAudio.tirar()) * 2 - 1) * 0.003 : 0;   // ≈ ±5 cents
    if (esMelodicoRR && offsetReproduccion !== undefined) {
      const topeRR = Math.max(0, (sampleBuffer.duration || 0) - 0.15);
      offsetReproduccion = Math.min(topeRR, (offsetReproduccion || 0) + (dadoDeRiff ? dadoDeRiff(4) : AzarDeAudio.tirar()) * 0.005);
    }
    const velocidadDeLecturaDeLaNota = rate * (1 + rateJitter + microVarRate);
    const factorDelAtaque = window.AfinacionDelAtaque ? window.AfinacionDelAtaque.factorDelArranque(centsDeAtaqueDeLaMuestra, centsDeLaMuestra, offsetReproduccion, zoneLoopStartSec) : 1;   // la nota corta suena el ataque, no el bucle
    source.playbackRate.setValueAtTime(velocidadDeLecturaDeLaNota * factorDelAtaque, time);
    // LIGADURA, tercera pieza: DESLIZAR la altura en los intervalos pequeños. En una cuerda
    // frotada el dedo se mueve por la cuerda, no salta; en un viento la nota cambia sin
    // cortar el aire. Un salto de tercera o más sí es un cambio de posición y NO se desliza
    // (deslizar una quinta suena a sirena). El deslizamiento es corto —20 ms— porque no es
    // un portamento expresivo, es la costura entre dos notas de la misma ligadura.
    // Knobs: LEGATO_GLISA_MAX_ST (def 2 semitonos), LEGATO_GLISA_MS (def 20; 0 lo apaga).
    if (ligaConLaAnterior && Number.isFinite(Number(vozLigadaPrevia && vozLigadaPrevia.midi))) {
      const saltoEnSemitonos = Math.abs(Number(midi) - Number(vozLigadaPrevia.midi));
      const topeGlisa = Number.isFinite(Number(window.LEGATO_GLISA_MAX_ST)) ? Number(window.LEGATO_GLISA_MAX_ST) : 2;
      const msGlisa = Number.isFinite(Number(window.LEGATO_GLISA_MS)) ? Number(window.LEGATO_GLISA_MS) : 20;
      // Y NO SE DESLIZA DOS VECES. Si el idioma ya escribió un portamento para esta nota
      // (`slideFromMidi`: el maqam árabe, el meend indio), ese manda — es una decisión
      // musical, no una costura. Encadenarle 20 ms más alarga un gesto ya medido.
      const yaHayPortamentoEscrito = Number(options && options.slideFromMidi) > 0;
      if (!yaHayPortamentoEscrito && saltoEnSemitonos > 0 && saltoEnSemitonos <= topeGlisa && msGlisa > 0) {
        const destino = velocidadDeLecturaDeLaNota * factorDelAtaque;
        // Se arranca en la altura de la nota ANTERIOR (mismo buffer, otra velocidad de
        // lectura) y se llega a la propia en 20 ms.
        const origen = Math.max(0.01, destino * Math.pow(2, (Number(vozLigadaPrevia.midi) - Number(midi)) / 12));
        try {
          // El origen también se acota: una rampa EXPONENCIAL desde 0 no existe y lanza.
          source.playbackRate.setValueAtTime(origen, time);
          source.playbackRate.exponentialRampToValueAtTime(Math.max(0.01, destino), time + msGlisa / 1000);
        } catch (error) {
          source.playbackRate.setValueAtTime(destino, time);
        }
      }
    }
    window.AfinacionDelAtaque?.programarLlegadaAlCuerpo({ velocidad: source.playbackRate, velocidadDelCuerpo: velocidadDeLecturaDeLaNota, factor: factorDelAtaque, inicio: time, inicioDelBucleSeg: zoneLoopStartSec, velocidadDeLectura: velocidadDeLecturaDeLaNota, desdeSeg: offsetReproduccion });
    // Cuarto de tono del maqam: el sample se afina en cents sobre el playbackRate.
    // GLIDE / deslizamiento (portamento del oud y el ney): en arabic y en algunas
    // notas (no todas, para no marear), la nota ENTRA deslizándose desde un poco
    // por debajo hasta su tono — el resbalón característico de la cuerda/aliento
    // árabe. Ramp corto (~45 ms) al inicio. Resto: afinación directa.
    const activeGenreLower = String(generoDelInterprete || generoActual || '').toLowerCase();   // el de quien canta (gestos)
    const activeBankLowerForPitch = String(activeRealBank || '').toLowerCase();
    // QANUN FUERA DEL GLIDE (2026-08-26, oído: "¿se pretende que el qanun suene así,
    // estirado?" — no). El qanun es cítara de PUENTES FIJOS: se afina con palancas
    // (mandal) y la nota pulsada no resbala — su glissando idiomático es la CASCADA de
    // notas, no el pitch-bend. Con 2 notas/s y el 40% resbalando 70-130 cents, el oído
    // lo lee como "todo estirado". El oud (sin trastes) y el ney/nay (aliento) sí.
    const arabicGlide = activeGenreLower === 'arabic'
      && /(oud|ney|buzuq|saz|nay)/.test(activeBankLowerForPitch)
      && !/qanun/.test(activeBankLowerForPitch)   // 'nay' no casa 'qanun', pero por si un banco compuesto lo llevara en el nombre
      && AzarDeAudio.tirar() < 0.4;
    // ── GESTOS DE ALIENTO (07-28, "no parecen trompetistas profesionales con sus
    // adornos y fraseos") ─────────────────────────────────────────────────────
    // Un soplador no PULSA las notas: ENTRA a ellas y las SUELTA. Los dos gestos que
    // más delatan a un humano son el SCOOP (la nota arranca por debajo y sube al tono,
    // porque el labio/caña se asienta) y la CAÍDA (al soltar el aire la nota se
    // desploma). Existía un scoop de jazz pero mal calibrado en tres cosas: (1) no
    // matcheaba 'sax' —justo el instrumento del que se quejó el usuario—, (2) sonaba
    // en TODAS las notas, lo que lo vuelve un tic mecánico en vez de un gesto, y
    // (3) 4-11 cents en 25 ms es una décima de semitono: inaudible, más un microdetune
    // que una intención. Ahora: solo al ENTRAR de frase (tras un silencio real, que es
    // donde el intérprete vuelve a colocar el labio), con magnitud audible.
    // Solo en la familia de fraseo SWING/POP: la clásica y la medieval NO hacen scoop,
    // y el árabe/indio ya tienen sus propios deslizamientos arriba.
    const esBancoDeAliento = /(sax|trumpet|cornet|trombone|flugelhorn|fluegelhorn|tuba|brass|clarinet|flute|oboe|bassoon|piccolo)/
      .test(activeBankLowerForPitch);
    // +fusion y +pop (2026-08-28, "las trompetas cantan a MIDI, zombies fantasmales"):
    // sus vientos son de banda pop/funk — el scoop y la caída son su idioma tanto como
    // en soul. Clásica/medieval siguen fuera (ahí el ataque limpio es lo correcto).
    const generoDeFraseoSoplado = /^(jazz|blues|swing|gypsyswing|funk|soul|ska|reggae|salsa|latin|bossanova|rocknroll|fusion|pop|funkrock)$/
      .test(activeGenreLower);
    const gestosDeAliento = esBancoDeAliento && (generoDeFraseoSoplado || state.autoComposerSongRecipe?.meri === true) && !options._sectionVoice;   // + la cara con shakuhachi (meri, 11-08)
    // ENTRADA DE FRASE = ha habido un silencio apreciable en este banco. Es la propia
    // respiración que escribe wind-phrasing.js la que crea estos huecos, así que ambas
    // capas se engranan: donde el compositor respira, el intérprete vuelve a atacar.
    // El registro guarda además el MIDI anterior (para el ligado de abajo) y se lleva
    // en TODOS los géneros (no solo los de fraseo soplado): el ligado es física del
    // instrumento, no un rasgo de estilo — el scoop sigue gateado por género.
    let entradaDeFrase = false;
    let notaContiguaDeFrase = false;
    let midiAnteriorDelBanco = null;
    if (esBancoDeAliento && !options._sectionVoice) {
      if (!window.__finDeAlientoPorBanco) window.__finDeAlientoPorBanco = Object.create(null);
      const registroAnterior = window.__finDeAlientoPorBanco[activeBankLowerForPitch];
      const finAnterior = registroAnterior ? registroAnterior.fin : NaN;
      const inicioAnterior = registroAnterior ? registroAnterior.inicio : NaN;
      midiAnteriorDelBanco = registroAnterior ? registroAnterior.midi : null;
      entradaDeFrase = !Number.isFinite(finAnterior) || (time - finAnterior) >= 0.22;
      // Contigua = viene DETRÁS de la anterior sin hueco apreciable. El guard de
      // inicioAnterior descarta las notas SIMULTÁNEAS (un acorde en banco de viento):
      // ligar medio acorde lo emborrona — cada nota del acorde conserva su ataque.
      notaContiguaDeFrase = Number.isFinite(finAnterior) && (time - finAnterior) <= 0.055
        && Number.isFinite(inicioAnterior) && (time - inicioAnterior) > 0.03;
      window.__finDeAlientoPorBanco[activeBankLowerForPitch] = { fin: time + Math.max(0, Number(duration) || 0), inicio: time, midi };
      // Estadísticas de sesión para sondas/consola (huecos acotados a 200 muestras).
      const statsLigado = window.__windLegatoStats || (window.__windLegatoStats = { notas: 0, contiguas: 0, ligadas: 0, huecos: [] });
      statsLigado.notas += 1;
      if (notaContiguaDeFrase) statsLigado.contiguas += 1;
      if (Number.isFinite(finAnterior) && statsLigado.huecos.length < 200) {
        statsLigado.huecos.push(Math.round((time - finAnterior) * 1000));
      }
    }
    // LIGADO DE VIENTO (07-31, "aún no suenan a músicos profesionales"): un soplador no
    // re-articula con la lengua cada nota de una frase — liga las contiguas, y solo la
    // primera del grupo lleva su transitorio de ataque. El sample grabado trae ese
    // "ta" de lengua/labio en sus primeros ~50-90 ms; en las notas ligadas entramos por
    // el CUERPO del sample (mismo truco que el salto de swell del arco, arriba) y el
    // ramp del envelope evita el click. Selectivo (~3 de 4 candidatas): el intérprete
    // real alterna grupos ligados y picados. La nota REPETIDA nunca se liga (el mismo
    // tono exige re-articulación).
    const ligadoDeViento = esBancoDeAliento && !options._sectionVoice
      && notaContiguaDeFrase
      && midiAnteriorDelBanco !== midi
      && AzarDeAudio.tirar() < 0.75;
    if (ligadoDeViento) {
      const saltoLigado = 0.05 + AzarDeAudio.tirar() * 0.04;   // se come la lengua, conserva el cuerpo
      const topeZonaLigado = (typeof maxStart === "number" && maxStart > 0) ? maxStart : Infinity;
      const topeBufferLigado = Math.max(0, (sampleBuffer.duration || 0) - 0.15);
      offsetReproduccion = Math.min((offsetReproduccion || 0) + saltoLigado, topeZonaLigado, topeBufferLigado);
      // Contador de sesión para sondas/consola: ¿cuántas notas han entrado ligadas?
      if (window.__windLegatoStats) window.__windLegatoStats.ligadas += 1;
    }
    // MEEND / GAMAKA (07-22): el fraseo INDIO se define por el DESLIZAMIENTO continuo entre notas
    // (el sitar/sarod ligan las notas conjuntas, no las atacan secas) — sin esto el indio suena a
    // "MIDI en escala rara". La nota se desliza desde el pitch de la ANTERIOR (portamento largo,
    // 130-270 ms) SOLO en grados conjuntos (1-5 st); los saltos grandes se pulsan directos. Solo el
    // lead melódico (no pad/drone). Knob: window.INDIAN_MEEND=false.
    // +saz/baglama (BUG de arrastre r172: al cambiar el lead indio dantranh→saz, el meend dejó
    // de matchear el banco nuevo → el portamento indio llevaba MUDO desde entonces).
    const esBancoMelodicoIndio = /(sitar|sarod|bansuri|dantranh|dan-tranh|veena|santoor|flute|violin|saz|baglama)/.test(activeBankLowerForPitch);
    // EL PORTAMENTO QUE VENÍA ESCRITO Y NADIE LEÍA (2026-08-09). `note.slideFromMidi` es el
    // campo con el que el compositor marca "esta nota entra deslizando desde aquella": lo
    // estampan maqam-idiom (meend de árabe/indio), el modo solo-portamento de balkan, la 303
    // y las capas de firma. Pero SOLO lo ejecutaba la voz de síntesis (reproducirVozSynth,
    // el slide 303) — los samplers lo ignoraban por completo. O sea: el meend del ney y del
    // oud, y el portamento balcánico, estaban COMPUESTOS y no sonaban.
    //
    // Lo que sí había en el sampler eran dos gestos INVENTADOS por el lado de audio: el meend
    // indio, que desliza desde `__lastIndianLeadMidi` (la última nota que sonó, que puede ser
    // de otra voz o de hace rato), y un glide árabe puramente aleatorio ("desde medio tono
    // por debajo", 40% de las notas). Dos sistemas paralelos que no se hablaban.
    //
    // Cuando la nota trae el portamento escrito manda ese, porque conoce el intervalo real y
    // la densidad que quiso el idioma. Cuando no lo trae, siguen los gestos de antes intactos.
    // Se acota a intervalos conjuntos (≤7 st): un salto grande no se desliza, se pulsa.
    const slideEscritoMidi = Number(options && options.slideFromMidi) || 0;
    // …Y EL PORTAMENTO ESCRITO TAMPOCO TOCA AL QANUN (2026-08-26, oído: "el qanun sigue
    // estirando algunas notas" tras quitar el glide aleatorio). El idiom maqam escribe
    // slideFromMidi en las notas del arreglo y este portamento lo ejecuta en CUALQUIER
    // banco — pero el qanun/santur son cuerda percutida-pulsada de afinación FIJA: no
    // pueden deslizar entre notas. Misma regla física que el glide y el vibrato.
    // …NI AL ARPA (2026-11-22, celta planxty: el Do# sonaba +12 c en canción y +3 la toma sola): 40 de sus Do# entraban
    // resbalando 80-110 ms desde un semitono arriba o dos abajo, y la cuerda pulsada de un arpa no desliza.
    const bancoSinPortamento = /(qanun|santur|hammered|dulcimer|celesta|musicbox|kalimba|harp)/
      .test(String(activeRealBank || '').toLowerCase());
    // EN ASIANDUB EL PORTAMENTO ESCRITO TAMPOCO ES DE TODOS (2026-10-22, oído: «¿el clarinete desafina a veces?»).
    // El 09-06 el meend inventado quedó solo para los que deslizan de verdad, pero el ESCRITO —maqam-idiom en modo
    // solo-portamento, un tercio de las notas conjuntas— lo seguía tocando cualquier banco: el clarinete del bazar
    // entraba 60-135 ms subiendo desde hasta 3 semitonos, que en un viento con llaves no es un gesto, es una nota
    // que no llega. Se queda en los de cuerda o aliento que resbalan (más el erhu, que vive de eso). B: MEEND_ASIANDUB_TODOS=true.
    const traveseraEnIndio = activeGenreLower === 'indian' && /transverse-flute/.test(activeBankLowerForPitch);   // Y EN INDIO TAMPOCO (11-08, «flautas demasiado estiradas»): meend y kampita de sitar en una flauta con llaves
    const portamentoDeQuienLoHace = (activeGenreLower !== 'asiandub' && !traveseraEnIndio)
      || window.MEEND_ASIANDUB_TODOS === true
      // …Y LA TRAVESERA TAMPOCO (10-26, «las flautas estiradas siguen desafinando»): heredó el trato de bansuri, que resbala
      // con el dedo sobre el agujero; una flauta con llaves no. Sin meend ni kampita en asiandub, y en indio desde el 11-08.
      || /(sitar|sarod|bansuri|veena|santoor|erhu)/.test(activeBankLowerForPitch);
    const portamentoEscrito = !bancoSinPortamento
      && portamentoDeQuienLoHace
      && slideEscritoMidi >= 24 && slideEscritoMidi <= 96
      && slideEscritoMidi !== midi
      && Math.abs(slideEscritoMidi - midi) <= 7;
    // Y por la misma razón, el meend en asiandub no puede ser SIEMPRE. Aquí no había dosis:
    // toda transición conjunta se deslizaba, lo que sumado al kampita dejaba la afinación en
    // movimiento perpetuo. En el raga eso es el fraseo; en la fusión es un efecto que cansa.
    // …Y EN INDIAN TAMPOCO (2026-08-26, oído: "el sitar suena fatal, estirado y feo" —
    // la MISMA queja que curó la dosis de asiandub). Con dosis 1 toda transición conjunta
    // desliza 130-270 ms, y sumado al kampita la altura no se posa nunca: en el raga real
    // ese fraseo lo dosifica la mano del intérprete; una rampa lineal en CADA nota es un
    // tic, no un idioma. Mitad de las transiciones ligadas, mitad pulsadas limpias.
    const dosisMeend = /^asiandub$/.test(activeGenreLower)
      ? (Number.isFinite(Number(window.MEEND_DOSIS_ASIANDUB)) ? Number(window.MEEND_DOSIS_ASIANDUB) : 0.45)
      : (/^indian$/.test(activeGenreLower)
        ? (Number.isFinite(Number(window.MEEND_DOSIS_INDIAN)) ? Number(window.MEEND_DOSIS_INDIAN) : 0.5)
        : 1);
    // EN ASIANDUB EL MEEND ES SOLO DE LOS QUE LO HACEN (2026-09-06, oído: "el sitar de asian
    // suena estirado por defecto" y "el violín también suena raro"; medido con la sonda de
    // registro: ni la cítara ni el violín se estiran de pitch — rate 1,00-1,12, sin bucle —,
    // lo que se oía era ESTE deslizamiento de entrada de 130-270 ms en casi la mitad de las
    // notas conjuntas). El dan tranh es cuerda pulsada: dobla DESPUÉS de pulsar, no resbala
    // al entrar; el violín en un dub no hace meend. Quedan sitar, sarod, bansuri, veena,
    // santoor y flauta. En indian sigue como estaba. Knob: MEEND_ASIANDUB_TODOS=true.
    const ultimaNotaDelBanco = (window.__lastIndianLeadMidiPorBanco && Number.isFinite(window.__lastIndianLeadMidiPorBanco[activeBankLowerForPitch]))
      ? window.__lastIndianLeadMidiPorBanco[activeBankLowerForPitch] : window.__lastIndianLeadMidi;
    const bancoConMeendEnAsiandub = /(sitar|sarod|bansuri|veena|santoor)/.test(activeBankLowerForPitch);   // sin la travesera (10-26)
    const meendIndio = !portamentoEscrito
      && window.INDIAN_MEEND !== false
      && /^(indian|asiandub)$/.test(activeGenreLower)
      && esBancoMelodicoIndio
      && ((activeGenreLower !== 'asiandub' && !traveseraEnIndio) || window.MEEND_ASIANDUB_TODOS === true || bancoConMeendEnAsiandub)
      && (dosisMeend >= 1 || AzarDeAudio.tirar() < dosisMeend)
      && Number.isFinite(ultimaNotaDelBanco)
      && Math.abs(midi - ultimaNotaDelBanco) >= 1
      && Math.abs(midi - ultimaNotaDelBanco) <= 5;
    let finDelMeend = time;
    // EL CUT ES UNA NOTA DE GRACIA, NO UN GLISSANDO (2026-09-11, cazador de estiradas en una polca celta: "lead 18/160
    // deslizada 16"; el usuario lo llamó "piu piu que se estira de forma sintética"). Acortar la rampa a 35 ms no bastaba:
    // seguía siendo una rampa de afinación desde el grado de arriba. El dedo del fiddler cae: la altura SALTA arriba,
    // se queda el golpe y SALTA a la nota.
    const cutDeArcoEscalonado = (activeGenreLower === 'celtic')
      && /(violin|viola|cello|fiddle)/.test(String(activeRealBank || '').toLowerCase());
    if (portamentoEscrito) {
      const distanciaEnSemitonos = Math.abs(slideEscritoMidi - midi);
      // Proporcional al intervalo: un semitono resbala rápido, una quinta tarda más en llegar.
      let duracionPortamento = Math.min(0.22, 0.06 + distanciaEnSemitonos * 0.025);
      // …PERO NUNCA MÁS DE UN TERCIO DE LA NOTA (2026-08-18, oído: "el oud del árabe estira
      // las notas de forma un poco extraña"). El tiempo de deslizamiento solo miraba el
      // INTERVALO, no cuánto dura la nota que lo recibe: 85 ms para un semitono, que en
      // árabe a ~100 BPM es el 57% de una nota de un paso (150 ms). Medido en un snapshot
      // real: 28 de 190 notas del oud llevan portamento y varias caen en notas de 1 y 2
      // pasos — el glissando se come casi toda la nota y nunca llega a haber altura
      // estable, que en un PULSADO (donde se espera un ataque limpio y afinado) se oye
      // como si la nota se estirara. En las notas largas no cambia nada: ahí el tercio
      // sobra de largo y sigue mandando el cálculo por intervalo.
      const segundosDeLaNota = Math.max(0, Number(duration) || 0);
      if (segundosDeLaNota > 0) duracionPortamento = Math.min(duracionPortamento, segundosDeLaNota / 3);
      // EL CUT DEL VIOLINISTA ES UN GOLPE DE DEDO, NO UNA RAMPA (2026-09-11, usuario en celta: "a veces hace
      // como piu piu que se estira de forma sintética"). celta-idiom convierte los cuts y taps del arco en
      // slideFromMidi (todas las notas repetidas y ~31 % del resto), y aquí se tocaban como una rampa lineal de
      // 110-135 ms sobre la muestra: un pitch-bend de sinte. El dedo de un fiddler cae en 30-40 ms. Knob:
      // window.CUT_DE_ARCO_SEC (def 0.035).
      if (/(violin|viola|cello|fiddle)/.test(String(activeRealBank || '').toLowerCase()) && activeGenreLower === 'celtic') {
        const cutDeArco = Number.isFinite(Number(window.CUT_DE_ARCO_SEC)) ? Math.max(0.012, Number(window.CUT_DE_ARCO_SEC)) : 0.035;
        duracionPortamento = Math.min(duracionPortamento, cutDeArco);
      }
      duracionPortamento = Math.max(0.012, duracionPortamento);   // suelo audible, no un salto seco
      source.detune.setValueAtTime((maqamCents || 0) + (slideEscritoMidi - midi) * 100, time);
      if (cutDeArcoEscalonado) source.detune.setValueAtTime(maqamCents || 0, time + duracionPortamento);
      else source.detune.linearRampToValueAtTime(maqamCents || 0, time + duracionPortamento);
      finDelMeend = time + duracionPortamento;
      if (!window.__portamentoStats) window.__portamentoStats = { sampler: 0, saltados: 0 };
      window.__portamentoStats.sampler += 1;
    } else if (slideEscritoMidi >= 24 && slideEscritoMidi !== midi) {
      if (!window.__portamentoStats) window.__portamentoStats = { sampler: 0, saltados: 0 };
      window.__portamentoStats.saltados += 1;   // traía slide pero era un salto grande: se pulsa
    }
    // ADORNOS DE ARCO ESCRITOS (2026-09-11, ver celta-idiom `adornoArco`). Roll = golpes de dedo arriba y abajo
    // DENTRO de la muestra que ya suena (saltos de detune de ≤35 ms, sin re-ataque: una arcada). Treble = tres
    // golpes de arco en la misma nota: la ganancia se hunde y se recupera dos veces en la primera corchea.
    const adornoArco = (options && options.adornoArco && typeof options.adornoArco === 'object') ? options.adornoArco : null;
    let gananciaDelTreble = null;
    if ((adornoArco && !portamentoEscrito)
        && /(violin|viola|cello|fiddle)/.test(String(activeRealBank || '').toLowerCase())) {
      const segundosDelAdorno = Math.max(0.08, Number(duration) || 0);
      const golpeDeDedo = Math.min(0.035, segundosDelAdorno / 8);
      const centsBaseAdorno = maqamCents || 0;
      const tocarGolpeDeDedo = (instante, semitonos) => {
        if (!Number.isFinite(Number(semitonos)) || Number(semitonos) === 0) return;
        source.detune.setValueAtTime(centsBaseAdorno + Number(semitonos) * 100, instante);
        source.detune.setValueAtTime(centsBaseAdorno, instante + golpeDeDedo);
      };
      if (adornoArco.tipo === 'roll') {
        tocarGolpeDeDedo(time + segundosDelAdorno * 0.33, adornoArco.arriba);
        tocarGolpeDeDedo(time + segundosDelAdorno * 0.62, adornoArco.abajo);
      } else if (adornoArco.tipo === 'rollCorto') {
        tocarGolpeDeDedo(time, adornoArco.arriba);
        tocarGolpeDeDedo(time + segundosDelAdorno * 0.45, adornoArco.abajo);
      } else if (adornoArco.tipo === 'treble') {
        gananciaDelTreble = audioCtx.createGain();
        const corcheaDelTreble = Math.min(segundosDelAdorno, 0.26);
        gananciaDelTreble.gain.setValueAtTime(1, time);
        for (const fraccion of [1 / 3, 2 / 3]) {
          const golpe = time + corcheaDelTreble * fraccion;
          gananciaDelTreble.gain.setValueAtTime(1, Math.max(time, golpe - 0.014));
          gananciaDelTreble.gain.linearRampToValueAtTime(0.3, golpe);
          gananciaDelTreble.gain.linearRampToValueAtTime(1, golpe + 0.022);
        }
      }
      const cuentaAdornos = (state.__adornosDeArcoStats || (state.__adornosDeArcoStats = {}));
      cuentaAdornos[adornoArco.tipo] = (cuentaAdornos[adornoArco.tipo] || 0) + 1;
    }
    // EL DEDO QUE LLEGA DESDE ABAJO (2026-10-16, «suenan un poco sintéticos»): ver ArcoDelViolin.entradaDeslizada.
    const finDeLaEntradaDeslizada = window.ArcoDelViolin?.entradaDeslizada(source.detune, { banco: activeRealBank, genero: activeGenreLower,
      esApoyo: isSupportPadVoice, yaAdornada: portamentoEscrito || meendIndio || !!adornoArco, tiempo: time, duracion: duration, centsBase: maqamCents });
    if (finDeLaEntradaDeslizada) finDelMeend = Math.max(finDelMeend, finDeLaEntradaDeslizada);
    if (meendIndio) {
      const desdeCents = (ultimaNotaDelBanco - midi) * 100;  // desde el pitch anterior DE ESTE BANCO
      let meendDur = 0.13 + AzarDeAudio.tirar() * 0.14;                      // 130-270 ms
      // EL MISMO TOPE QUE EL PORTAMENTO ESCRITO (2026-08-18, oido: "en asian dub se estiran
      // las notas de forma extrana, pareciendo fantasmales"). El tercio-de-la-nota se anadio
      // arriba para el oud del arabe, pero ESTA rama —la del meend indio, por la que pasa
      // TODO el lead de asiandub: el regex de banco melodico indio incluye `flute` y
      // `dantranh`, medido 265 de 265 voces— se quedo sin el. Y aqui el descuadre es peor:
      // 130-270 ms fijos, sin mirar la nota. A ~100 BPM una nota de un paso dura ~150 ms, o
      // sea que el glissando se comia la nota ENTERA y no llegaba a existir altura estable
      // en ningun momento: eso es justo lo que el oido llama "fantasmal", una voz que nunca
      // se posa en una nota. En las notas largas el tercio sobra de largo y no cambia nada.
      const segundosDeLaNotaMeend = Math.max(0, Number(duration) || 0);
      if (segundosDeLaNotaMeend > 0) meendDur = Math.min(meendDur, segundosDeLaNotaMeend / 3);
      meendDur = Math.max(0.012, meendDur);   // suelo audible, no un salto seco
      source.detune.setValueAtTime((maqamCents || 0) + desdeCents, time);
      source.detune.linearRampToValueAtTime(maqamCents || 0, time + meendDur);
      finDelMeend = time + meendDur;
    }
    // GAMAKA (kampita) — el pendiente #1 del plan étnico: el meend liga las notas, pero el raga
    // VIVE en la oscilación que RODEA la nota larga (el kampita del sitar/voz: la nota no se
    // sostiene quieta, tiembla alrededor del tono y se asienta). Tras aterrizar el meend, la
    // nota larga oscila ±38 cents a ~5.5 Hz DECAYENDO (4 vaivenes → quieta) → "instrumento
    // vivo", no MIDI sostenido. Solo notas largas del lead indio, ~55% (no todas: alternancia
    // idiomática), nunca en voz económica (móvil).
    // ASIANDUB NO ES MÚSICA CLÁSICA INDIA (2026-08-09, oído: "el sitar suena demasiado raro,
    // puede ser un efecto guapo pero todo el rato suena como estirado"). El kampita al 55 % de
    // las notas largas, con ±30-46 cents de oscilación, es el fraseo del raga — y ahí está
    // bien. Pero asiandub es FUSIÓN: el sitar es un color sobre un groove dub, no un solista
    // de música clásica, y con esa dosis la afinación no para quieta nunca. Se le baja al
    // 18 %: el gesto aparece de vez en cuando, como acento, en vez de ser el estado normal
    // del instrumento. En `indian` se queda como estaba. Knob GAMAKA_DOSIS_ASIANDUB.
    // (Descartado que fuera el banco: el sitar tiene 17 muestras con huecos de 2-3 semitonos,
    // así que el estiramiento por transposición es de medio tono largo y no se oye.)
    // Indian baja de 0.55 → 0.32 (2026-08-26, misma tanda que la dosis de meend): con el
    // meend ya a la mitad, el kampita a más de la mitad de las notas largas seguía dejando
    // el sitar "sin posarse". El gesto queda como ACENTO frecuente, no como estado normal.
    const dosisGamaka = /^asiandub$/.test(activeGenreLower)
      ? (Number.isFinite(Number(window.GAMAKA_DOSIS_ASIANDUB)) ? Number(window.GAMAKA_DOSIS_ASIANDUB) : 0.18)
      : (/^indian$/.test(activeGenreLower)
        ? (Number.isFinite(Number(window.GAMAKA_DOSIS_INDIAN)) ? Number(window.GAMAKA_DOSIS_INDIAN) : 0.32)
        : 0.55);
    if (!window.__VOZ_ECONOMICA
        && /^(indian|asiandub)$/.test(activeGenreLower) && esBancoMelodicoIndio
        && !(activeGenreLower === 'asiandub' && /flute/.test(activeBankLowerForPitch)) && !traveseraEnIndio   // la travesera no tiembla ±40 c (10-26; indio 11-08)
        && Number(duration) >= 0.4 && AzarDeAudio.tirar() < dosisGamaka) {
      const baseCents = maqamCents || 0;
      const anchoGamaka = 30 + AzarDeAudio.tirar() * 16;   // ±30-46 cents (kampita audible, no vibrato tímido)
      const periodoGamaka = 0.09 + AzarDeAudio.tirar() * 0.04; // ~5-7 Hz por semiciclo
      let tGamaka = finDelMeend + 0.04;
      for (let ciclo = 0; ciclo < 4; ciclo += 1) {
        const decae = 1 - ciclo * 0.22;               // el temblor se asienta
        source.detune.linearRampToValueAtTime(baseCents + anchoGamaka * decae, tGamaka);
        tGamaka += periodoGamaka;
        source.detune.linearRampToValueAtTime(baseCents - anchoGamaka * 0.6 * decae, tGamaka);
        tGamaka += periodoGamaka;
      }
      source.detune.linearRampToValueAtTime(baseCents, tGamaka + 0.05);  // se asienta en el tono
    }
    if (meendIndio || portamentoEscrito) { /* rampa ya programada arriba */ } else if (arabicGlide) {
      const glideCents = 70 + AzarDeAudio.tirar() * 60;  // ~medio tono a un tono
      source.detune.setValueAtTime((maqamCents || 0) - glideCents, time);
      source.detune.linearRampToValueAtTime(maqamCents || 0, time + 0.045);
    } else if (gestosDeAliento && entradaDeFrase) {
      // SCOOP de entrada: 25-70 cents (un cuarto de tono largo) subiendo en 45-80 ms.
      // Audible como GESTO sin llegar a desafinar: cuando la nota se asienta ya está
      // en su tono, y el oído lo lee como "ha entrado soplando", no como "está mal".
      const scoopCents = 25 + AzarDeAudio.tirar() * 45;
      source.detune.setValueAtTime((maqamCents || 0) - scoopCents, time);
      source.detune.linearRampToValueAtTime(maqamCents || 0, time + 0.045 + AzarDeAudio.tirar() * 0.035);
    } else if (isFlamencoGuitarSample
        && /^(solea|solea[rs]?|sole[aá]|siguiriya[s]?|seguiriya[s]?|martinete|ca[nñ]a|fandango[s]?|taranto[s]?|taranta[s]?|malague[nñ]a[s]?|minera)$/
          .test(String(((state.autoComposerSongRecipe) || {}).subgenre || (state.autoComposerSongRecipe || {}).name || '').toLowerCase())
        && Number(duration) >= 0.18
        && AzarDeAudio.tirar() < (0.22 + (1 - Math.max(0, Math.min(1, Number(state.autoComposerEnergy) || 0.5))) * 0.34)) {
      // QUEJÍO ÁRABE-ANDALUSÍ (07-25, herencia del maqam en el cante jondo — la ESENCIA árabe del
      // flamenco): en los palos HONDOS (soleá/siguiriya/martinete/fandango…) la nota entra con un lamento
      // MICROTONAL — sube desde ~35-70 cents por debajo hasta el tono, el "ay" del cante, el melisma
      // morisco. Solo palos hondos (los festeros bulería/rumba/alegrías son brillantes, SIN quejío).
      // ENERGÍA-CONSCIENTE (07-25, "a los versos les falta poesía"): MÁS quejío en los versos calmados
      // (energía baja → hasta ~0.56, el cante hondo lírico y melismático) y MENOS en el frenesí del clímax
      // (energía alta → ~0.22, ahí manda el picado técnico). Justo como el flamenco real: la POESÍA vive en
      // el verso lento, la TÉCNICA en la subida.
      const quejioCents = 35 + AzarDeAudio.tirar() * 35;
      source.detune.setValueAtTime((maqamCents || 0) - quejioCents, time);
      source.detune.linearRampToValueAtTime(maqamCents || 0, time + 0.07 + AzarDeAudio.tirar() * 0.05);
    } else if (maqamCents) {
      source.detune.setValueAtTime(maqamCents, time);
    }
    // CAÍDA / fall-off: el gesto de CIERRE del metal y del sax — al soltar el aire la nota
    // se desploma medio tono o más. Solo en notas LARGAS, que tras wind-phrasing.js son
    // justo las que CIERRAN frase: la caída desemboca en la respiración, como en el
    // instrumento real. Selectiva (~30%): un fall en cada nota larga sería un tic.
    const centsDeLaVoz = (maqamCents || 0) + (options._sectionVoice && Number.isFinite(options._sectionDetuneCents) ? options._sectionDetuneCents : 0);   // base de los gestos largos: sin el detune de sección, vibrato y caída devolvían la voz al unísono
    let inicioDeCaida = Infinity;
    if (gestosDeAliento && !options.remate
        && Number(duration) >= 0.42 && !meendIndio && !arabicGlide && !portamentoEscrito && AzarDeAudio.tirar() < (state.autoComposerSongRecipe?.meri ? 0.5 : 0.3)) {
      inicioDeCaida = time + Number(duration) * (state.autoComposerSongRecipe?.meri ? 0.55 : 0.74);   // el MERI del shakuhachi (cara koto-dub, 11-08): más a menudo, antes, más lento
      const finDeCaida = time + Number(duration) * 0.97;
      const caidaCents = state.autoComposerSongRecipe?.meri ? 45 + AzarDeAudio.tirar() * 45 : 110 + AzarDeAudio.tirar() * 130;   // ~1 a 2 semitonos hacia abajo (el meri, medio tono escaso: baja la barbilla)
      source.detune.setValueAtTime(centsDeLaVoz, inicioDeCaida);
      source.detune.linearRampToValueAtTime(centsDeLaVoz - caidaCents, finDeCaida);
    }
    // Voz de SECCIÓN: detune garantizado alrededor del lead (±cents), para que tenga cuerpo aunque el rateJitter salga pequeño.
    if (options._sectionVoice && Number.isFinite(options._sectionDetuneCents) && !meendIndio && !arabicGlide && !portamentoEscrito) {
      source.detune.setValueAtTime(centsDeLaVoz, time);
    }
    // BEND (blues): la nota se ataca en su sitio y SUBE mientras suena, empujada por el
    // dedo que dobla la cuerda. Va al final de la cadena a propósito: todo lo de arriba son
    // gestos de ENTRADA (portamento, glide, scoop) que escriben el detune en `time`, y el
    // bend es lo contrario — arranca cuando la nota ya está sonando, así que puede convivir
    // con ellos sin pisarse. La espera antes de doblar es lo que lo hace sonar a mano y no a
    // pitch-bend de secuenciador. Se mantiene arriba, sin volver: en el fraseo de blues el
    // bend sostenido es lo normal.
    const bendCents = Number(options && options.bendUpCents) || 0;
    if (bendCents > 0 && Number(duration) >= 0.25) {
      const centsDePartida = centsDeLaVoz;
      const esperaAntesDeDoblar = Math.max(0.08, Math.min(0.3, Number(duration) * 0.3));
      const cuantoTardaEnDoblar = 0.12 + AzarDeAudio.tirar() * 0.06;
      const arranqueDelBend = Math.max(finDelMeend, time + esperaAntesDeDoblar);
      source.detune.setValueAtTime(centsDePartida, arranqueDelBend);
      source.detune.linearRampToValueAtTime(centsDePartida + bendCents, arranqueDelBend + cuantoTardaEnDoblar);
      if (!window.__bendStats) window.__bendStats = { aplicados: 0 };
      window.__bendStats.aplicados += 1;
    }
    // VIBRATO DEL SOLISTA (2026-08-25, saneamiento "intención sin lector"): los perfiles de
    // MelodyHumanizer llevan vibrato POR GÉNERO desde el principio (el manouche ancho y rápido,
    // el celta casi nulo, el jazz con delay…) y humanizeNote lo calculaba nota a nota — pero
    // NINGÚN llamador lo consumía: tablas afinadas, mudas desde siempre. Este es su lector:
    // oscilación decreciente-estable sobre el detune, arrancando tras el delay del perfil
    // (el vibrato de un intérprete no entra con el ataque: la nota se asienta y LUEGO ondula).
    // Mecánica calcada del kampita de arriba (rampas lineales por semiciclo).
    // Unidades: vibratoDepth viene en "semitonos" (0.01-0.06) → a cents tal cual (×100) sería
    // 1-6: inaudible. Escala por knob (def ×5 → ±5-30 cents, vibrato de intérprete, no de saw
    // de secuenciador); memoria de nivel: dar el knob y que el oído fije el número.
    // Convivencia: fuera indian/asiandub (el gamaka ES su vibrato), y nunca sobre un bend
    // (deja el detune en +bendCents; ondular alrededor de la base lo desafinaría de golpe).
    // Knob: window.MELODY_VIBRATO=false · window.MELODY_VIBRATO_SCALE (def 5).
    // …Y NUNCA SOBRE UN PULSADO (2026-08-26, oído en acustico: "se estiran algunas notas").
    // El perfil acustico lleva vibratoDepth 0.04 → ±20 cents; sobre una guitarra española
    // PULSADA la ondulación sinusoidal no se lee como vibrato de mano sino como nota que
    // se estira/ondula (warble). Mismo criterio físico que BANCOS_PULSADOS: la cuerda
    // pulsada decae — el vibrato continuo es de sostenidos (arco, viento, voz, synth).
    const bancoPulsadoParaVibrato = typeof INSTRUMENT_REAL_SAMPLER_BANKS !== "undefined"
      && INSTRUMENT_REAL_SAMPLER_BANKS[String(activeRealBank || "")]?.plucked === true;
    const vibratoDeNota = options && options.vibrato;
    if (vibratoDeNota && vibratoDeNota.enabled
        && !meendIndio && !arabicGlide && !portamentoEscrito && !(bendCents > 0)
        && !/^(indian|asiandub)$/.test(activeGenreLower)
        && !bancoPulsadoParaVibrato
        && Number(duration) >= 0.3 && !window.__VOZ_ECONOMICA) {
      const escalaVibrato = Number.isFinite(Number(window.MELODY_VIBRATO_SCALE))
        ? Math.max(0, Number(window.MELODY_VIBRATO_SCALE)) : 5;
      const centsVibrato = Math.min(45, Math.max(0, Number(vibratoDeNota.depth) || 0) * 100 * escalaVibrato);
      const hzVibrato = Math.max(2.5, Math.min(8, Number(vibratoDeNota.rate) || 5));
      const arranqueVibrato = Math.max(finDelMeend, time + Math.max(0.05, Number(vibratoDeNota.delay) || 0.15));
      const finDeNota = Math.min(time + Number(duration) * 0.95, inicioDeCaida);   // con caída, el vibrato para antes: ondular y desplomarse a la vez eran saltos de altura
      if (centsVibrato >= 2 && arranqueVibrato < finDeNota - 0.1) {
        const baseVib = centsDeLaVoz;
        const semiciclo = 0.5 / hzVibrato;
        source.detune.setValueAtTime(baseVib, arranqueVibrato);
        let tVib = arranqueVibrato + semiciclo;
        let signo = 1;
        // Entra creciendo (los dos primeros vaivenes al 60/85%): mano que empieza a ondular.
        let ciclo = 0;
        while (tVib < finDeNota && ciclo < 24) {
          const crece = ciclo === 0 ? 0.6 : (ciclo === 1 ? 0.85 : 1);
          source.detune.linearRampToValueAtTime(baseVib + signo * centsVibrato * crece, tVib);
          signo = -signo;
          tVib += semiciclo;
          ciclo += 1;
        }
        source.detune.linearRampToValueAtTime(baseVib, Math.min(tVib, finDeNota));
        if (!window.__vibratoStats) window.__vibratoStats = { aplicados: 0 };
        window.__vibratoStats.aplicados += 1;
      }
    }
    // WOW/FLUTTER — la afinación que respira (2026-08-26, lección del IDM nostálgico escocés del
    // radar de referencias): esa nostalgia es CINTA — una deriva lenta de ±8-14
    // cents en los sostenidos, sin periodicidad de vibrato (rampas aleatorias a ~0.4 Hz).
    // Solo el rincón downtempo (lofi/chillout/ambient/newage/sueno) y solo pistas de
    // colchón/tecla con nota larga; nunca sobre una rampa ajena (meend/glide/portamento/
    // bend/vibrato ya programados). Knobs: WOW_FLUTTER=false · WOW_FLUTTER_CENTS (def 11).
    if ((/^(lofi|chillout|ambient|newage|sueno|ingravidez)$/.test(activeGenreLower))
        && /^(pad|synth_pad|chords|keys|strings|instrument|lead|melody)$/.test(String(options.trackId || '').toLowerCase())
        && Number(duration) >= 1.2
        && !meendIndio && !arabicGlide && !portamentoEscrito && !(bendCents > 0)
        && !(options.vibrato && options.vibrato.enabled)
        && !window.__VOZ_ECONOMICA) {
      const centsWow = Number.isFinite(Number(window.WOW_FLUTTER_CENTS))
        ? Math.max(2, Math.min(25, Number(window.WOW_FLUTTER_CENTS))) : 11;
      const baseWow = centsDeLaVoz;
      let tWow = time + 0.15;
      const finWow = time + Number(duration) * 0.96;
      source.detune.setValueAtTime(baseWow, time);
      // 3-5 rampas lentas a puntos aleatorios dentro de ±cents: deriva, no vibrato.
      let guardWow = 0;
      while (tWow < finWow && guardWow < 6) {
        const objetivoWow = baseWow + (AzarDeAudio.tirar() * 2 - 1) * centsWow;
        const tramoWow = 0.9 + AzarDeAudio.tirar() * 1.4;   // ~0.4 Hz de movimiento
        tWow = Math.min(finWow, tWow + tramoWow);
        source.detune.linearRampToValueAtTime(objetivoWow, tWow);
        guardWow += 1;
      }
    }
    // Recordar el pitch del lead indio → el MEEND de la siguiente nota se desliza desde aquí.
    if (/^(indian|asiandub)$/.test(activeGenreLower) && esBancoMelodicoIndio) {
      window.__lastIndianLeadMidi = midi;
      // POR BANCO (2026-09-06): con una sola variable, el violín deslizaba desde la última nota
      // de la cítara y al revés — un glide desde otra pista es lo que suena "raro".
      if (!window.__lastIndianLeadMidiPorBanco) window.__lastIndianLeadMidiPorBanco = Object.create(null);
      window.__lastIndianLeadMidiPorBanco[activeBankLowerForPitch] = midi;
    }
    // EL BUCLE NO RE-DISPARA EL ATAQUE (2026-08-13, oído: "todos los instrumentos
    // suenan como estirados" — y el 07-29 ya se oyó como "efecto alargado forzado").
    // loopStart era el offset = el ARRANQUE de la zona, transitorio incluido: cada
    // vuelta del bucle re-picaba el chiff/pluck del ataque — el estirón metálico.
    // Práctica de sampler de toda la vida: el bucle vive en el SOSTENIDO, pasado el
    // ataque (~120 ms o el 25% de lo disponible, lo que sea menor).
    const saltoDeAtaque = Math.min(0.12, Math.max(0, (safeZoneEnd - offset) * 0.25));
    // LOOP HORNEADO MANDA (2026-09-09): si la capa trae loopStart/loopEnd del manifest (costura
    // fundida en el archivo por hornear-loops.py), el bucle vive ahí y no se inventa. Solo si
    // caben dentro del buffer y son coherentes. Knob: window.LOOPS_HORNEADOS = false.
    const loopHorneado = window.LOOPS_HORNEADOS !== false
      && Number.isFinite(zoneLoopStartSec) && Number.isFinite(zoneLoopEndSec)
      && zoneLoopEndSec > zoneLoopStartSec + 0.01 && zoneLoopEndSec <= bufferDuration;
    const loopStart = loopHorneado ? zoneLoopStartSec : Math.max(0, Math.min(safeZoneEnd - 0.02, offset + saltoDeAtaque));
    // EL BUCLE USA TODO EL SOSTENIDO, NO UNA VENTANITA (2026-09-05, oído: "suena a lata").
    // `windowSec` es la ventana de LECTURA del sample (de dónde empieza a sonar y cuánto se
    // recorre), y puede bajar a 0,25 s. Usarla también como final del bucle dejaba ciclos de
    // ~0,13 s descontando el salto de ataque: un bucle tan corto repite el mismo trocito de
    // sostenido decenas de veces por segundo y eso NO suena a instrumento, suena a lata —
    // la periodicidad artificial se oye como resonancia metálica. Es el mismo defecto que ya
    // se cazó una vez aquí ("sonido metálico/granular"), pero por el otro extremo: entonces
    // era que hacía bucle de más, ahora es que el bucle es demasiado corto.
    // Ahora el bucle recorre TODO el material que queda tras el ataque: más variación dentro
    // del ciclo y menos periodicidad audible.
    const finalDelBucle = safeZoneEnd;
    const loopEnd = loopHorneado ? zoneLoopEndSec : Math.max(loopStart + 0.01, finalDelBucle);
    // FIX BUG 2: Solo hacer loop si la nota es más larga que el sample disponible
    // Antes: activaba loop para cualquier sample > 5ms, causando sonido metálico/granular
    const sampleAvailableDuration = safeZoneEnd - offset;
    const noteDuration = duration * (1.1 + lengthBias * 0.4); // Misma lógica que endAt
    // EL BUCLE SE DECIDE CON LA NOTA REAL, NO CON LA INFLADA (2026-09-05). `noteDuration`
    // lleva el margen de cola (hasta ×1,5) que sirve para calcular el final con su release;
    // usarlo también para decidir el bucle metía bucles donde la nota CABÍA en la muestra.
    // Medido en asiandub con `registro-y-estirado-headless`: el ney hacía bucle en el 16 %
    // de sus notas con nota media 0,63 s y muestra media 0,85 s — cabían todas. Ese bucle
    // innecesario es el "efecto alargado forzado" que el usuario oye desde que se creó el
    // género. La cola se sigue calculando igual: lo único que cambia es cuándo hay bucle.
    // Knob de vuelta: BUCLE_POR_NOTA_REAL (inlineado el 2026-10-16: siempre activo) = false.
    const duracionParaBucle = duration;
    // PULSADO (plucked:true del banco — guitarra flamenca/española): la cuerda se pulsa y DECAE,
    // NUNCA en bucle. Esta ruta (la del AutoDJ por pista) ignoraba el flag → una nota larga
    // activaba loop y la guitarra sonaba a ARPA/órgano sostenido (start-sample-voice sí lo respeta).
    // `sinBucle: true` (travesera recta, 2026-10-22): tampoco entra en bucle, pero sin el resto del trato de pulsada.
    // Un picado tampoco: la toma es golpe y cola, y en bucle sería un tartamudeo metálico.
    const bancoEsPulsado = bancoDeLaZona !== activeRealBank || (typeof INSTRUMENT_REAL_SAMPLER_BANKS !== "undefined"
      && (INSTRUMENT_REAL_SAMPLER_BANKS[String(activeRealBank || "")]?.plucked === true
        || INSTRUMENT_REAL_SAMPLER_BANKS[String(activeRealBank || "")]?.sinBucle === true));
    // EN SEGUNDOS QUE SE OYEN, NO EN SEGUNDOS DEL ARCHIVO: una muestra leída al doble dura la mitad. Sin dividir, una nota
    // aguda agotaba la muestra sin bucle y una grave entraba en bucle teniendo material para llegar al final.
    const materialEnTiempoReal = sampleAvailableDuration / Math.max(0.05, velocidadDeLecturaDeLaNota);
    source.loop = !bancoEsPulsado && duracionParaBucle > materialEnTiempoReal * 0.9 && sampleAvailableDuration > 0.1;
    if (source.loop) {
      source.loopStart = loopStart;
      source.loopEnd = loopEnd;
    }
    filter.type = "lowpass";
    // METALES — VELOCITY → BRILLO (lo que hace que "suene a alguien tocando"): una
    // trompeta real es oscura/aterciopelada en piano y brillante con el "blat" metálico
    // en forte. Con un solo sample por nota el cutoff era FIJO → todas las notas igual de
    // brillantes = mecánico. Aquí el brillo escala con la velocity SOLO en metales
    // (suave→oscuro, fuerte→brillante) + una pizca de variación por nota (humaniza, para
    // que dos notas seguidas no sean idénticas). Es "capas de velocidad" por síntesis:
    // un solo banco que responde a la dinámica como si tuviera capas pp/mf/ff.
    const isBrassSample = /(trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|brass)/
      .test(String(activeRealBank || ""));
    // HUMANIZACIÓN DE DINÁMICA — TODOS los samples melódicos (antes SOLO metales):
    // las melodías mandan velocities casi planas y 41/45 bancos tienen UNA sola capa de
    // dinámica → sin esto, piano/sax/cuerda/flauta suenan uniformes/mecánicos (todas
    // las notas igual de fuerte). Variamos la velocity ±10% por nota → afecta a la
    // GANANCIA (dinámica viva, fraseo, como un intérprete real). Es seguro y natural en
    // CUALQUIER timbre; el BAJO se excluye (debe ir tight en el pocket). El barrido de
    // BRILLO por velocity se deja SOLO en metales abajo: en sax/cuerda sonaba artificial
    // (decisión verificada a oído), porque un lowpass no imita de verdad una capa ff.
    const isBassSampleForDynamics = /(^|[-_])bass/.test(String(activeRealBank || ""));
    if (!stable && !isBassSampleForDynamics) {
      velocity = clamp((Number(velocity) || 0) * (0.90 + AzarDeAudio.tirar() * 0.20), 0.10, 1.8);
    }
    let brassBrightness = 1;
    // La trompeta/trombón VSCO (isRealTrumpetSample) recibe la curva SUAVE (la del
    // jazz): la exclusión total ("ruta limpia" como el sax) la dejaba sin respuesta
    // dinámica de brillo y como SOLISTA sonaba apagada/plana ("tocan fantasmas").
    // La curva fuerte sigue reservada a los brass sintéticos.
    if (isBrassSample) {
      // Acento coherente del metal: la velocity (ya humanizada arriba) sube brillo Y
      // volumen a la vez (acento = más fuerte y más brillante), como un fraseo real.
      const velBrightness = (isJazzTrumpetSample || isRealTrumpetSample)
        ? 0.95 + clamp(Number(velocity) || 0, 0, 1.1) * 0.24
        : 0.6 + clamp(Number(velocity) || 0, 0, 1.3) * 0.6; // ~0.6 (pp) .. ~1.38 (ff)
      const perNoteJitter = stable ? 1 : (1 + (AzarDeAudio.tirar() * 0.1 - 0.05)); // ±5% extra por nota
      brassBrightness = velBrightness * perNoteJitter;
    }
    // Cuerda frotada: el violín/ensemble se volvía demasiado agudo al combinar
    // zonas altas + makeup real + cutoff abierto. No es falta de volumen: es exceso
    // de armónico superior. Cerramos brillo de forma dependiente de la nota.
    const isBowedStringSample = /(violin|viola|cello|string)/.test(String(activeRealBank || ""));
    // VOZ DE FIDDLE (2026-10-11), apagada por defecto: ver src/instruments/arco-del-violin.js.
    const esVozDeFiddle = !!window.ArcoDelViolin?.vozDeFiddleActiva({ banco: activeRealBank, genero: generoDelInterprete, esApoyo: isSupportPadVoice });
    const esColinaDelPuente = !esVozDeFiddle && !!window.ArcoDelViolin?.colinaDelPuenteActiva({ banco: activeRealBank, genero: generoDelInterprete, esApoyo: isSupportPadVoice });
    // EL FIDDLE DE APOYO de country (2026-10-28): valle en el puente y techo de 4,6 kHz; ver arco-del-violin.js.
    const esFiddleDeApoyo = !esVozDeFiddle && !esColinaDelPuente && !!window.ArcoDelViolin?.fiddleDeApoyoActivo({ banco: activeRealBank, genero: generoDelInterprete, esApoyo: isSupportPadVoice });
    // EL PARCHE DEL BANJO (2026-10-15): el guitjo de ganjo viene sin brillo de origen. Ver src/instruments/parche-del-banjo.js.
    const esParcheDelBanjo = !!window.ParcheDelBanjo?.parcheActivo({ banco: activeRealBank, esApoyo: isSupportPadVoice });
    // Doma de brillo de las cuerdas frotadas. OJO: este multiplicador NO es el limitante
    // real — unas líneas más abajo hay un `Math.min(sampleCutoff, techoPorAltura)` con
    // stringCeiling, y ESE es el que manda. Subir este valor no cambia nada (probado y
    // medido el 2026-07-28: el centroide del violín aislado no se movía). Si buscas el
    // brillo de las cuerdas, el sitio es stringCeiling.
    const bowedStringTame = isBowedStringSample
      ? (/(cello)/.test(String(activeRealBank || "")) ? 0.86 : (0.76 - noteNorm * 0.14))
      : 1;
    // AGUDOS DEL VIOLÍN: "gritan / pitan los oídos" (oído 07-27, clásica). Medido sobre el
    // banco Iowa (scripts + FFT por muestra): a partir de F5 (77) las capas ff concentran
    // 40-70% de su energía en 2-5 kHz — la banda donde el oído duele — y su PICO sube ~3 dB
    // sobre el registro medio (79ff −5.4 dBFS vs 72ff −6.1, 83ff −3.0). Es el mismo patrón
    // espectral que la gaita: no sobra volumen, sobra FILO en una banda concreta. El lowpass
    // no sirve (el filo vive por DEBAJO del corte), así que lo doma un dip en 3 kHz que crece
    // con la altura. alturaDeCuerda: 0 en D5(74), 1 en A#5(82)+. Knob: STRING_HIGH_TAME=false.
    const domaAgudosCuerdaOn = isBowedStringSample && window.STRING_HIGH_TAME !== false;
    const alturaDeCuerda = isBowedStringSample ? clamp((targetMidi - 74) / 8, 0, 1) : 0;
    // SEGUNDA ETAPA PARA LA CIMA (2026-07-30, oído: "en clásica y orquesta hay agudos que
    // hacen mal al oído, muy agudos, chirrían"). La rampa de arriba SATURA en A#5 (82) y ahí
    // se queda, pero el clamp del violín llega a 96 (Do7) y el de la viola a 88: catorce
    // semitonos por encima del tope de la doma en los que la aspereza sigue creciendo y
    // nadie la toca. Se añade un tramo EXTRA que solo actúa por encima de 82, así la zona
    // 74-82 —la que ya se validó de oído— queda EXACTAMENTE igual.
    const alturaExtremaCuerda = isBowedStringSample ? clamp((targetMidi - 82) / 10, 0, 1) : 0;
    // GAITA (caña del chanter): brillante y PENETRANTE por naturaleza; sus notas AGUDAS
    // (E5-G5) concentran armónicos en 2-5 kHz — la banda donde el oído duele — y encima
    // la muestra G5 sale ~3 dB más fuerte que el resto (medido). Queja recurrente del
    // usuario "las notas agudas hacen daño": los intentos previos capaban el PITCH o
    // bajaban el gain PLANO, pero la dureza es ESPECTRAL POR NOTA. Domamos brillo Y nivel
    // dependientes de la altura, agresivo solo en la cima del chanter (el cuerpo grave
    // conserva su timbre de caña). bagpipeHigh: 0 en C5↓, 1 en G5. Knob: BAGPIPE_HIGH_TAME=false.
    const isBagpipeSample = /(bagpipe|gaita|biniou|chanter)/.test(String(activeRealBank || ""));
    const bagpipeTameOn = isBagpipeSample && window.BAGPIPE_HIGH_TAME !== false;
    const bagpipeHigh = isBagpipeSample ? clamp((targetMidi - 72) / 7, 0, 1) : 0;
    const bagpipeTame = bagpipeTameOn ? (1 - bagpipeHigh * 0.42) : 1;
    // Vientos soplados de UNA sola capa de velocidad (sax/clarinete/flauta/ney/recorder/
    // whistle/oboe): el banco no trae muestra pp vs ff, así que sin ayuda suenan planos y
    // "de plástico" al repetirse (limitación real que marca validate:instruments). Igual que
    // el brass, hacemos que la velocity module el BRILLO del filtro para fingir capas
    // dinámicas: nota suave = más aire/oscura (menos armónico agudo), nota fuerte = abierta
    // y presente. Suave (~0.3) → ~0.74; fuerte (~1.1) → ~1.16. Reversible con el flag.
    const isBreathyWindSample = /(ney|nay|kawala|kaval|flute|recorder|clarinet|sax|oboe|mizmar|zurna|duduk|shakuhachi|panflute|pan-flute|whistle|bagpipe|gaita)/.test(String(activeRealBank || ""));
    // …PERO TRES DE ESA LISTA SÍ TRAEN CAPAS (2026-08-28, contadas en los manifests:
    // sax 119 archivos / 41 zonas = 2,9 capas por nota; clarinet 3,0; transverse-flute
    // 1,9 — frente a ney, flute, panflute, bagpipe y sax-tenor, que sí son de una sola).
    // A esos tres se les estaba aplicando el remedio de los que NO tienen capas, así que
    // la dinámica de timbre se cobraba DOS VECES: la muestra pp grabada y, encima, el
    // filtro fingiendo una muestra pp. Una nota suave salía el doble de oscura de lo que
    // el instrumentista tocó, y una fuerte el doble de abierta. Es el mismo patrón de
    // doble descuento que el charles (velocity baja + pieceGain bajo).
    const bancoDeVientoConCapas = /(^|[^a-z])(sax|clarinet|transverse-flute)([^a-z-]|$)/.test(String(activeRealBank || ""))
      && !/sax-tenor/.test(String(activeRealBank || ""));
    let windBrightness = 1;
    if ((isBreathyWindSample && !isBrassSample)
        && !(bancoDeVientoConCapas)) {
      const velWind = clamp(Number(velocity) || 0, 0, 1.2);
      const perNoteBreath = stable ? 1 : (1 + (AzarDeAudio.tirar() * 0.06 - 0.03)); // ±3% aliento por nota
      windBrightness = (0.62 + velWind * 0.5) * perNoteBreath; // ~0.62 (silencio) .. ~1.22 (ff)
    }
    // PULSADOS Y DE FUELLE DE UNA SOLA CAPA (2026-08-28, censo del frente de material):
    // 14 bancos vivos tienen UNA capa de velocity y NINGUNO se compensaba — entre ellos
    // la guitarra flamenca (48 notas: el lead de flamenco y electro-flamenca), el
    // contrabajo de jazz/bossa/celta, el arpa celta, el acordeón y el órgano
    // renacentista. Sin capas, tocar suave y tocar fuerte da la MISMA muestra: la
    // dinámica solo mueve el volumen y el oído lo lee como MIDI. La física es la misma
    // que en los vientos —más fuerza = más armónicos— así que se aplica el mismo remedio
    // que ya usa isBreathyWindSample, con recorrido algo menor (una púa abre menos que
    // un soplo). Excluidos a propósito: los bancos de gesto percusivo (metal-perc,
    // drums-*) y los que ya tienen su propia curva (flamenca conserva la suya encima).
    // OJO AL NOMBRE DEL BANCO VIVO (2026-08-31, oído: "violines y acordeones"). La lista
    // decía `accordion-real` y el banco que usan los NUEVE géneros con acordeón (celta,
    // balcánica, gypsyswing…) es `accordion` a secas — que no matchea. O sea que el
    // acordeón que suena era justo el que NO recibía la compensación: 1 sola capa de
    // velocity y sin brillo por dinámica, tocar suave y tocar fuerte daba la MISMA muestra
    // y solo cambiaba el volumen. Es el oído leyéndolo como "MIDI".
    // Mismo caso que la gaita en su gemela (check:gemelas, 08-28): el banco vivo fuera de
    // la lista que lo tenía que cubrir.
    const esPulsadoUnaCapa = /(guitar-flamenca|upright-bass|folk-harp|accordion|renaissance-organ|tubular-bells|fm-piano|bass-stac-kar|harmonium)/
      .test(String(activeRealBank || ""));
    let pluckedBrightness = 1;
    if (esPulsadoUnaCapa) {
      const velPluck = clamp(Number(velocity) || 0, 0, 1.2);
      pluckedBrightness = 0.74 + velPluck * 0.34;   // ~0.74 (pp) .. ~1.15 (ff)
    }
    // FIX: Aumentado cutoff base y máximo para más brillo (igualar synths)
    // 0.70→0.85 (oído 07-18 "sucia, sin brillo, lejana"): el 0.70 se puso para domar las
    // agudas cristalinas, pero eso ya lo cura el techo de plegado C5 del banco — con 0.70
    // TODO el registro quedaba velado (el oído lo lee como sucio+lejano a la vez).
    const flamencoGuitarBrightness = guitarraDelAlmaConPresencia ? 1 : (isFlamencoGuitarSample ? (0.95 - noteNorm * 0.1) : 1);   // 11-24: 0,85−0,14 → 0,95−0,10 (ver la cadena de la flamenca)
    const sampleCutoffBase = (2400 + (1 - grain) * 8000 + punch * 4000) * articulationCfg.cutoffMul * brassBrightness * bowedStringTame * windBrightness * bagpipeTame * flamencoGuitarBrightness * pluckedBrightness;
    // AIRE DE LOS SAMPLES ×1,3 (2026-09-08, medido publicando el corte real: con grain 0,25 y
    // punch 0,3 la fórmula de arriba deja la guitarra en 9,2 kHz y el rhodes en 8,6 — un
    // lowpass ahí quita justo el aire que el sample real trae grabado. El "grain" sigue
    // mandando el reparto relativo (más grain = más oscuro); esto solo sube el techo de
    // todos por igual. Los topes por banco (metal, cuerda, gaita, flamenca) siguen debajo.
    // Knob: SAMPLE_AIRE_MUL (1 = como antes).
    const aireSamples = Math.max(0.5, Math.min(2, Number.isFinite(Number(window.SAMPLE_AIRE_MUL)) ? Number(window.SAMPLE_AIRE_MUL) : 1.3));
    let sampleCutoff = clamp(sampleCutoffBase * aireSamples * (1 - noteNorm * 0.12), 1200, 18000);
    // SIN VELO (2026-10-16, PLAN-DIEZ F2.1): la fórmula filtra TODA grabación (guitarra ~9 kHz, piano ~8,6) y un
    // sampler no filtra por defecto — causa común del «sin brillo» (banjo, violín, metales). Suelo genérico a 16 kHz;
    // los topes por banco de abajo (gaita, fiddle, metal agudo, flamenca, trackFilter) se decidieron a oído y mandan.
    if (window.SAMPLES_SIN_VELO !== false) sampleCutoff = Math.max(sampleCutoff, 16000);   // knob: =false → antes
    if (bagpipeTameOn) {
      // Techo de brillo que BAJA con el registro: el chanter grave conserva cuerpo
      // (~4200 Hz), la cima se corta a ~2600 Hz → fuera el filo penetrante de 3-8 kHz
      // sin perder el carácter de caña (los primeros armónicos siguen ahí).
      sampleCutoff = Math.min(sampleCutoff, 4200 - bagpipeHigh * 1600);
    }
    ({ sampleCutoff } = domarAgudosDeCuerda({ isBowedStringSample, activeRealBank, domaAgudosCuerdaOn, alturaDeCuerda, alturaExtremaCuerda, sampleCutoff }));
    if (esFiddleDeApoyo) sampleCutoff = Math.min(sampleCutoff, window.ArcoDelViolin.techoDelFiddleDeApoyo());
    if (isBrassSample) {
      // El metal AGUDO no tenía techo (a diferencia de la cuerda): la cadena brassBrightness
      // abría el cutoff hacia ~18 kHz y las notas altas ZUMBABAN / "parecían gaita" (fizz de
      // 5-9 kHz, armónicos reedy). Techo que BAJA con el registro: conserva el brillo brassy
      // en medios (~9500 Hz) y corta el filo reedy en la cima (~4800 Hz en C6). Solo toca
      // agudos (C5 hacia abajo, sin cambio).
      const brassHigh = clamp((targetMidi - 72) / 12, 0, 1);   // 0 en C5↓, 1 en C6↑
      sampleCutoff = Math.min(sampleCutoff, 9500 - brassHigh * 4700);
    }
    if (isFlamencoGuitarSample) {
      // 4700→6000 (oído 07-18): la uña del nylon vive en 5-8 kHz; el tope a ~4 kHz velaba
      // el ataque. El guitarClickTame (−2.6dB@3100) y el lowpass guitarAir@6100 siguen
      // domando el click — este techo solo deja pasar el cuerpo del ataque.
      sampleCutoff = guitarraDelAlmaConPresencia
        ? Math.max(Math.min(sampleCutoff, 10500), 9000)   // sobre la base electrónica: el techo arriba (ver guitarraDelAlmaConPresencia)
        : Math.min(sampleCutoff, 6000 - noteNorm * 1200);
    }
    // LA ELÉCTRICA SALE POR UNA PANTALLA (2026-10-17, el usuario sobre el rock: «chillonas, demasiado brillantes»).
    // Las Karoryfer son limpias y el ampli por voz les pone la ganancia, pero ningún altavoz de guitarra pasa de
    // ~6-7 kHz (una 4x12 cae a pico a partir de 5): sin ese techo, la saturación mete armónicos hasta donde el oído
    // los lee como filo. Techo de cabina por encima de todo lo demás: ELECTRICA_TOPE_HZ (def 6500; 0 = sin tope).
    if (realGuitarMode) {
      const topeDeCabina = Number.isFinite(Number(window.ELECTRICA_TOPE_HZ)) ? Number(window.ELECTRICA_TOPE_HZ) : 6500;
      if (topeDeCabina > 0) sampleCutoff = Math.min(sampleCutoff, topeDeCabina);
    }
    if (esVozDeFiddle) sampleCutoff = window.ArcoDelViolin.corteDeFiddle(sampleCutoff);
    if (trackFilter != null) sampleCutoff = Math.min(sampleCutoff, trackFilter);
    filter.frequency.setValueAtTime(sampleCutoff, time);
    // LO QUE EL MOTOR DECIDIÓ, PUBLICADO (2026-09-08): el corte real de cada voz de sample,
    // acumulado por banco, para que el audit lo lea en vez de teorizar sobre grain/punch.
    anotarCorteDeSample(String(activeRealBank || 'sin-banco'), sampleCutoff);
    filter.Q.value = Math.max(0.35, Math.min(0.7, 0.5 + noteNorm * 0.06));
    const palmaSobreLaCuerda = realGuitarMode && articulation === 'palm-mute' && !!window.SueltaDeCuerda; /* palma antes del ampli, la hereda el doble: suelta-de-cuerda.js */ if (palmaSobreLaCuerda) window.SueltaDeCuerda.apagarConLaPalma(filter, time, sampleCutoff, Math.min(1, Number(velocity) || 0));
    // Divisor 80 (antes 34): con spread alto (newage 28 / ingravidez 38) el divisor 34
    // daba ±1.1 de paneo ALEATORIO POR NOTA → en leads de sample sostenido (pad/flauta/
    // cuerda) cada nota saltaba a tope L/R en vez de un shimmer coherente. 80 mantiene el
    // movimiento estéreo pero sin slamming.
    const sampleRandomPan = stable ? 0 : (AzarDeAudio.tirar() * 2 - 1) * (state.instrumentSpread / (realGuitarMode ? 72 : 80));
    // Reparto estéreo de la sección: la voz extra se coloca a su atril (izq/der del lead centrado).
    const panDeSeccion = (options._sectionVoice && Number.isFinite(options._sectionPan)) ? options._sectionPan : 0;
    pan.pan.value = clamp(sampleRandomPan + trackPan + panDeSeccion, -1, 1);
    const cfg = getInstrumentConfig("mic-sample") || {};
    const baseAttack = Number.isFinite(Number(cfg.attack)) ? Number(cfg.attack) : 0.01;
    // LIGADO DE ARCO (2026-09-11, usuario en celta: "los tirirori suenan muy raros, no están trabajados, cuando el
    // violín toca muchas notas rápido"). Un fiddler toca la ráfaga con UNA arcada para dos, tres o cuatro notas y
    // cambia la altura con el dedo; aquí cada semicorchea (~120 ms) era una muestra nueva con rampa de 2,5 ms, cola
    // de 180 ms que empezaba a apagarse nada más sonar y la nota anterior muriendo encima: piquitos solapados. La
    // nota ligada entra suave (18 ms), sin cola larga y fundiéndose con la anterior en 30 ms; cada arcada (2-4
    // notas, variable) la abre un ataque normal. La nota repetida nunca se liga.
    const claveVozArco = `${String((options && options.trackId) || '').toLowerCase()}·${String(activeRealBank || '').toLowerCase()}`;
    const vozArcoPrevia = (window.__vozSolista || {})[claveVozArco];
    let notasEnArcada = 1;
    let largoDeArcada = 2 + Math.floor(AzarDeAudio.tirar() * 3);
    let ligadoDeArco = false;
    // El ligado general (LEGATO_SAMPLER, decidido arriba) trae ya el ataque suave a TODOS
    // los bancos sostenidos; lo de abajo sigue siendo el sorteo de ARCADAS del violín, que
    // es otra cosa: cuántas notas caben en una arcada antes de cambiar de dirección.
    if (ligaConLaAnterior) ligadoDeArco = true;
    if (esArcoSolista
        && vozArcoPrevia && Number.isFinite(vozArcoPrevia.inicio)
        && (time - vozArcoPrevia.inicio) > 0.03 && vozArcoPrevia.fin >= time - 0.06
        && (Number(duration) || 0) <= 0.35 && vozArcoPrevia.midi !== midi) {
      // ARCADA ESCRITA (2026-09-11): si el idioma marcó la arcada de la nota (celta-idiom: reel ligando la corchea de
      // contratiempo con el pulso siguiente, jig 1+2, punteados…), manda ella; el sorteo queda para lo que no la trae.
      const arcadaEscrita = options && (options.arcada === 'ligada' || options.arcada === 'nueva') ? options.arcada : null;
      const notasSiLiga = (vozArcoPrevia.notasEnArcada || 1) + 1;
      if (arcadaEscrita) {
        ligadoDeArco = arcadaEscrita === 'ligada';
        notasEnArcada = ligadoDeArco ? notasSiLiga : 1;
      } else if (notasSiLiga <= (vozArcoPrevia.largoDeArcada || largoDeArcada)) {
        ligadoDeArco = true;
        notasEnArcada = notasSiLiga;
        largoDeArcada = vozArcoPrevia.largoDeArcada || largoDeArcada;
      }
    }
    if (ligadoDeArco) {
      const cuentaArco = (state.__arcoLigadoStats || (state.__arcoLigadoStats = { ligadas: 0 }));
      cuentaArco.ligadas += 1;
    }
    const ataqueDeLaVoz = ligadoDeArco
      ? 0.018
      : ligaGuitarraSolista
      ? 0.008                                  // hammer-on: el dedo, no la púa
      : Math.max(0.0025 + noteNorm * 0.0018, baseAttack * (1 - punch * 0.58) * articulationCfg.attackMul);
    // EL MORDISCO DEL ARCO (2026-11-13, el usuario: «no parece que se toquen con un arco»). La nota corta de arco entra
    // por el CUERPO de la muestra (el salto de swell de arriba: hasta 0,28 s) y la envolvente subía en 3-5 ms: medido en
    // la frase del banco, el ataque tras un silencio llegaba en 12 ms, una tecla; la toma de Iowa en crudo, 70 ms (arco
    // lento de estudio) y el violín real de Medley, 20 ms. Entrando por el cuerpo, la envolvente hace el mordisco.
    // Rejilla 0-0,07 s (violín celta y clásico): los DOS detectores mejoran a la par (celta −7,1/−7,3 → −6,8/−6,4) y el
    // ataque medido pasa de 6-9 a 15-17 ms (real 20); las bandas no se mueven.
    const entraPorElCuerpo = esArcoConSwell && !ligadoDeArco && Number(offsetReproduccion) > Number(offset) + 0.02;
    const mordiscoDelArco = 0.07;
    let attack = entraPorElCuerpo ? Math.max(ataqueDeLaVoz, mordiscoDelArco) : ataqueDeLaVoz;
    // Sustain para samples - nivel reducido para evitar saturación
    const sustain = Math.max(0.18, (0.32 + grain * 0.25 + lengthBias * 0.12) * articulationCfg.sustainMul);
    // EL SUELO DEL GATE, EN UNIDADES MUSICALES (2026-08-05). El 0.4 s fijo se puso para
    // que un sample corto fuera "claramente audible" — pero es reloj de PARED sobre música
    // que se mide en PASOS: a 90 BPM son 2,4 pasos y a 158 BPM son 4,2 (¡un cuarto de
    // compás!). Medido: en indian el lead escribe 8,5 notas/compás de mediana 1 paso y
    // cada nota solapaba 1,4 pasos con la siguiente de forma permanente (ratio sonado/
    // escrito ×2,0; la flauta ×1,5) — el "se estiran mucho las notas" del usuario. En
    // asiandub (158 BPM) el 83 % de las notas se estiraban ×2,6 y sus CINCO voces se
    // fundían en un pad continuo sin un solo ataque que marcara el pulso: "pobre y sin
    // marcha". El mismo barro explica parte del "aturullado" y del "los instrumentos
    // compiten" en otros géneros rápidos.
    // Ahora el suelo es el MENOR de: 0,4 s (el de siempre, para tempos lentos) y 1,25
    // pasos del tempo vivo — nunca más de una corchea larga. Se conserva un mínimo
    // absoluto de 90 ms para que ningún sample quede en un clic inaudible.
    const pasoSegundosGate = (typeof window.stepDuration === 'function')
      ? Number(window.stepDuration())
      : (60 / Math.max(40, Number(state.bpm) || 120) / 4);
    const sueloGate = (!Number.isFinite(pasoSegundosGate) || pasoSegundosGate <= 0)
      ? 0.4
      : Math.max(0.09, Math.min(0.4, pasoSegundosGate * 1.25));
    let endAt = time + Math.max(sueloGate, duration * (1.1 + lengthBias * 0.4) * articulationCfg.gateMul);
    if (esArcoDeLinea && articulation !== 'staccato') endAt = Math.max(endAt, window.ArcoDelViolin.finDeLineaDeArco(time, duration, ligadoDeArco));
    // LA CUERDA SUENA (07-12, oído: "sigue seco y a golpe, más que a cuerda"):
    // con notas de corchea el gate cortaba el eléctrico a 0.4 s con release de
    // 70 ms — solo quedaba el ATAQUE (el "golpe"). Una cuerda pulsada real
    // resuena hasta la siguiente pulsación: a los bancos de bajo se les deja
    // CAMPANA mínima (decay natural, el sustain 0.75 ya pone el cuerpo) y un
    // release largo (ver sampleReleaseTail). Knob: window.BASS_RING_SEC.
    // Def 0.85 VALIDADO A OÍDO 07-12 ("mucho mejor así, deja el ring en 0.85").
    const esBancoBajoRing = /bass/.test(String(activeRealBank || ""));
    if (esBancoBajoRing) {
      const bassRingSec = Number.isFinite(Number(window.BASS_RING_SEC))
        ? Math.max(0.3, Math.min(2.5, Number(window.BASS_RING_SEC))) : 0.85;
      endAt = Math.max(endAt, time + bassRingSec);
    }
    // CAMPANA TAMBIÉN PARA LA CUERDA PULSADA ACÚSTICA (2026-08-06, oído en radio:
    // "al rasgueo y las guitarras les falta cuerpo, como si se cortara sin terminar
    // de sonar, perdiendo vibración y calidez"). La misma enfermedad que el bajo curó
    // el 07-12: el gate musical apaga la voz a la duración de rejilla (~0,2 s el
    // rasgueo) y el release se capa a 0,35 s — total ~0,5 s con fundido forzado,
    // contra 1,5-2 s de resonancia real de una española. La campana NO sostiene nada
    // artificialmente: el decay está GRABADO en el sample; mantener la envolvente
    // abierta solo deja que la grabación suene entera. Knob: window.NYLON_RING_SEC.
    // …Y PARA EL BANJO (2026-11-10, el usuario en celta banjo-jig: «suena muy raro, como notas cortadas antes de tiempo»).
    // El jig va a 185 BPM: notas de 80-160 ms que el gate apagaba a su duración de rejilla, de una muestra que dura
    // 1,5 s. Un banjo no se amortigua entre nota y nota: la cuerda suena hasta que se vuelve a pulsar. Medio segundo de
    // campana —su decay grabado es rápido— deja oír la cuerda sin emborronar el reel.
    if (String(activeRealBank || '') === 'banjo') endAt = Math.max(endAt, time + 0.5);
    // LA GAITA NO RESPIRA ENTRE NOTAS (2026-11-10, el usuario en celta: «la gaita sale cortada también»). Medido en la
    // gaita sola de pipe-march: entre nota y nota el puntero caía 17 dB durante 15 ms, 2,3 veces por segundo. El fuelle
    // no para: la nota se sostiene entera hasta que entra la siguiente (el relevo monofónico la cierra en 45 ms) y por
    // eso dura un poco más que su casilla y casi no lleva cola propia (abajo, sampleReleaseTail).
    const esGaitaDeFuelle = /(bagpipe|gaita)/.test(String(activeRealBank || ''));
    if (esGaitaDeFuelle && articulation !== 'staccato') endAt = Math.max(endAt, time + duration + 0.09);
    const esCuerdaPulsadaRing = /^(guitar-flamenca|guitar-spanish|guitar-classical)$/.test(String(activeRealBank || ""));
    if (esCuerdaPulsadaRing) {
      const nylonRingSec = Number.isFinite(Number(window.NYLON_RING_SEC))
        ? Math.max(0.3, Math.min(2.5, Number(window.NYLON_RING_SEC))) : 0.9;
      // LA CAMPANA RESPETA EL CAMBIO DE ACORDE (2026-08-07, oído tras subir: "las
      // melodías aún suenan un poco disonantes en banda y acústicos"). La resonancia
      // de 0,9 s hacía que las notas nacidas al final del compás sonaran ENCIMA del
      // acorde siguiente (el acorde cambia por compás) — un guitarrista real amortigua
      // con la mano al cambiar. La campana se acota al horizonte del acorde: lo que
      // queda de compás más una cola corta de amortiguado (0,18 s). Las notas
      // tempranas resuenan enteras; las tardías se apagan con el cambio.
      // Knob NYLON_RING_SEC sigue mandando como TOPE.
      const pasoEnCompasRing = ((Number(state.step) || 0) % 16 + 16) % 16;
      const horizonteAcordeSec = Number.isFinite(pasoSegundosGate) && pasoSegundosGate > 0
        ? (16 - pasoEnCompasRing) * pasoSegundosGate + 0.18
        : nylonRingSec;
      endAt = Math.max(endAt, time + Math.max(0.25, Math.min(nylonRingSec, horizonteAcordeSec)));
    }
    // LA NOTA ACABA CON EL MATERIAL, NO DE GOLPE (2026-09-09). MEDIDO con
    // `npm run eval:samplecorto -- --genres=sueno,ingravidez`: el 25 % de las voces de sueño y
    // el 37 % de las de ingravidez piden MÁS tiempo del que les queda de audio y no tienen
    // bucle (el arpa es `plucked`, y ahí el bucle está prohibido a propósito) — el resto del
    // catálogo va al 0-3 %. Cuando eso pasa, el buffer se queda sin muestras mientras la
    // envolvente sigue en sostenido: el sonido desaparece en seco. Es el "sueño tiene como
    // cortes" del oído del usuario, y no es un clic (la sonda de chisporroteo da 0,02/s y la de
    // parones, ninguno): es una nota cercenada.
    // El arreglo no puede ser activar el bucle —una cuerda pulsada decae, buclarla suena a
    // órgano— así que se adelanta el FINAL: la nota termina justo donde termina su material y
    // el release cae dentro, que es lo que hace una cuerda de verdad. Solo acorta, nunca alarga.
    if (!source.loop
        && Number.isFinite(sampleAvailableDuration) && sampleAvailableDuration > 0.05) {
      // La velocidad DECIDIDA, no `playbackRate.value`: esa lectura da lo de ahora, y la nota se programa en el futuro,
      // así que salía 1 y la cuenta fallaba con cualquier nota transportada. Una nota subida se quedaba sin material
      // antes del final calculado y moría en seco, y una bajada se acortaba teniendo muestra de sobra.
      const velocidadDeLectura = Math.max(0.05, velocidadDeLecturaDeLaNota);
      const finDelMaterial = time + sampleAvailableDuration / velocidadDeLectura;
      // margen de 20 ms: el último tramo de la envolvente necesita muestras donde caer
      if (finDelMaterial - 0.02 > time + 0.06 && finDelMaterial - 0.02 < endAt) {
        endAt = finDelMaterial - 0.02;
        if (!window.__notaAcabaConMaterial) window.__notaAcabaConMaterial = { veces: 0, segundosRecortados: 0 };
        window.__notaAcabaConMaterial.veces += 1;
      }
    }
    // Normalizar la ventaja estructural de los bancos reales frente a los synths.
    // Antes algunos bancos empujaban demasiado el sample aunque la pista tuviera
    // el mismo volume/pan/filter que el resto.
    // Clamp subido de 1.12 a 1.5: el techo anterior RECORTABA todos los gainMul
    // (1.38-1.62 diseñados como "presencia restaurada") de vuelta a 1.12, dejando
    // los samples reales ~2-3 dB por debajo de lo previsto. 1.5 deja aplicar la
    // presencia sin exagerar (el limiter del master protege el resto).
    // Techo de bankGain y finalVelocity SUBIDO (antes 1.5/1.2): los renders SF2 de
    // oud/ney (y otros samples reales) salen ~10x por debajo de la percusión → la
    // melodía del lead quedaba INAUDIBLE (peak ~0.06 vs ~0.5 de drums). Verificado
    // con analyser. El limiter del master protege de saturación.
    // Suelo 0.92→0.25: el suelo alto se pensó para subir bancos flojos, pero ANULABA
    // las bajadas deliberadas (la gaita "apagada" a gainMul 0.4 sonaba a 0.92, +7 dB
    // sobre la intención). Los gainMul de la tabla son curados; 0.25 solo protege de
    // basura accidental.
    let bankGain = window.NivelDelBanco.gananciaDelPerfil({ bankProfile, activeRealBank, generoActual, generoDelInterprete, isSupportPadVoice }); const bancoEsFrio = bankGain < 1;
    // Nivel de las notas AGUDAS de la gaita: la cima del chanter (y en especial G5, medida
    // ~3 dB más fuerte) se atenúa progresivamente → deja de "saltar" y hacer daño. Va sobre
    // CUALQUIER género (ingravidez incluida), a diferencia del boost de lead celta de arriba.
    if (bagpipeTameOn) bankGain *= (1 - bagpipeHigh * 0.30);
    // Cuerda frotada: las capas ff agudas del banco salen ~3 dB por encima del registro medio
    // (medido) → además de filar, SALTAN. Atenuación muy leve (máx −1.2 dB en la cima): el
    // grueso de la cura es espectral (el dip de 3 kHz); bajar más revive el "el violín lead no
    // se oye" que costó arreglar. El registro cantábile (≤D5) queda intacto.
    if (domaAgudosCuerdaOn) bankGain *= (1 - alturaDeCuerda * 0.13) * (1 - alturaExtremaCuerda * 0.10);
    // Nivelado de la MUESTRA concreta (manifest .gainMul): lo último que se aplica al nivel
    // del banco, para que corrija sobre lo que ya haya decidido el perfil y las domas.
    if (trimDeMuestra !== 1) {
      bankGain = clamp(bankGain * trimDeMuestra, 0.05, 3.0);
    }
    const { finalVelocity, velocidadDelPico, bancoTrasElSuelo, sostenDeLaNota } = window.NivelDelBanco.suelosDeLaNota(velocity, articulationCfg.velocityMul, bankGain, bancoEsFrio, sustain, realGuitarMode);
    // EL NIVEL DEL BANCO TIENE UN DUEÑO (2026-10-18, PLAN-DIEZ F2.6): makeup por familia, empujón de
    // fusión, compensación del arpa, trim medido por banco y trim del comping viven juntos, con su
    // porqué, en src/instruments/nivel-del-banco.js. Mismos números (176.640 casos idénticos).
    const isBassSample = /(^|[-_])bass/.test(String(activeRealBank || ""))
      || /^bass/.test(String(activeRealBank || ""));
    const { realBankMakeup, fusionSampleMakeup, harpNoteCompensation, bankLoudnessTrim, rhythmCompTrim }
      = window.NivelDelBanco.factores({ activeRealBank, generoActual, generoDelInterprete, isSupportPadVoice, isBassSample, requestedTrackId, noteNorm });
    // CONVERGENCIA A LA TABLA OBJETIVO (src/config/mix-target-table.js): corrección por
    // género×rol calibrada MIDIENDO (eval:balance contra la tabla), no a ojo. Nace en 1
    // (tabla de correcciones vacía); tope ±6 dB dentro de la propia tabla.
    // × MARGEN DEL BUS DE SINTES (2026-09-26): en las fases apiladas de acid el colchón y el stab
    // entran más bajos para que la suma no recorte el saturador del bus (margen-del-bus-de-sintes.js).
    // Va aquí, fuera del suelo del pico: bajar la velocity no movía nada porque el pad vive en ese suelo.
    const objetivoGeneroTrim = ((typeof window.getMixConvergeMul === "function")
      ? window.getMixConvergeMul(generoActual, requestedTrackId) : 1)
      * (window.MargenDelBusDeSintes ? window.MargenDelBusDeSintes.recorteDeVoz(requestedTrackId) : 1);
    // EL SUELO ES DE LA NOTA, NO DE LA MEZCLA (2026-09-29): el 0,15 envolvía el producto ENTERO y
    // devolvía a 0,15 toda voz que las ganancias (MIX_CONVERGE_DB incluido) dejaban por debajo; los
    // recortes se quedaban a medias (rock: 120-250 Hz 48 → 35 % al arreglarlo). Suelo a la NOTA
    // (ataque × velocity) y ganancias después. Knob: window.SUELO_DE_PICO_SOLO_NOTA = false.
    // El hammer-on pica menos (×0,8), pero SOLO en el pico: el sostén no se toca, o volverían los huecos.
    const picoDeLaNota = ((realGuitarMode ? 0.56 : 0.56) + punch * 0.10) * velocidadDelPico * (1 - noteNorm * 0.03)
      * (ligaGuitarraSolista ? 0.8 : 1);
    const gananciasDeLaVoz = sueloDeVolumen(trackVolume) * bancoTrasElSuelo * realBankMakeup * fusionSampleMakeup * harpNoteCompensation * bankLoudnessTrim * rhythmCompTrim * objetivoGeneroTrim;
    const samplePeak = (window.SUELO_DE_PICO_SOLO_NOTA === false
      ? Math.max(0.15, picoDeLaNota * gananciasDeLaVoz)
      : Math.max(0.15, picoDeLaNota) * gananciasDeLaVoz) * Math.pow(10, compensacionDeArranqueDb / 20);
    // SUELO DE ENVOLVENTE PROPORCIONAL, NO ABSOLUTO (2026-07-31). Los `Math.max(0.05, …)` de
    // abajo eran un suelo FIJO: una voz de una pista apagada (volumen 0,0001) seguía sosteniendo
    // a 0,05, o sea −26 dB. Mismo fantasma que el suelo de volumen de pista, por otra puerta.
    // El suelo sigue haciendo falta —exponentialRampToValueAtTime(0) lanza y una envolvente sin
    // cuerpo suena a clic— pero tiene que escalar con la voz: una fracción de SU pico, que ya
    // lleva dentro el volumen de pista.
    const sueloEnvolvente = Math.max(0.00002, samplePeak * 0.08);

    // Envelope mejorado para samples: decay más largo, sustain más alto
    const sampleDecay = Math.max(0.06, Math.min(0.18, (endAt - time) * 0.12));
    // EL ATAQUE CABE EN LA NOTA (2026-11-13). Con el mordisco del arco (70 ms) ataque + caída suman 130 ms, y el suelo
    // del gate pasados ~145 BPM es menor: la suelta («a cero en endAt») caía ANTES que la rampa al sostenido, Web Audio
    // la reordenaba y la exponencial que sale de 0 salta de golpe al final → un chasquido tras cada nota corta de arco
    // en csárdás, kopanica o bluegrass rápidos. El ataque se acorta lo justo para que la envolvente acabe antes que la nota.
    attack = Math.max(0.002, Math.min(attack, (endAt - time) - sampleDecay - 0.01));
    // Bajo: release LARGO (la cola de la cuerda muriendo, no una guillotina de
    // 70 ms) — el resto de bancos conserva la cola corta de siempre.
    // CUERDA PULSADA ACÚSTICA (07-30, oído: "la guitarra tiene dejes extraños… puede que al
    // final; también las acompañantes suenan un poco extrañas").
    // El mismo razonamiento que ya se validó a oído para el BAJO —"una cuerda pulsada real
    // resuena hasta la siguiente pulsación: la cola de la cuerda muriendo, no una guillotina
    // de 70 ms"— vale igual para las guitarras de nylon, y de hecho más: su decay es largo y
    // audible. La flamenca se quedaba en 180 ms y la española/clásica ni eso, porque caían al
    // release GENÉRICO de 120 ms: la nota se cortaba mientras aún sonaba, y eso es
    // exactamente lo que se oye como un final antinatural. En el rasgueo se nota el doble
    // (son varias cuerdas a la vez), que es por qué "las acompañantes" también.
    // 200-350 ms: por debajo del bajo (más grave, resuena más) y muy por encima de la
    // guillotina. Knob: window.NYLON_RELEASE_SEC.
    const esCuerdaPulsadaAcustica = /^(guitar-flamenca|guitar-spanish|guitar-classical)$/.test(String(activeRealBank || ""));
    const nylonRelease = Number.isFinite(Number(window.NYLON_RELEASE_SEC))
      ? Math.max(0.05, Math.min(0.8, Number(window.NYLON_RELEASE_SEC))) : null;
    // LAS FAMILIAS QUE SOSTIENEN NO SE GUILLOTINAN (2026-08-23, oído en balkan: "los
    // acordeones parecen cortarse sin llegar a completar lo que van a decir, lo mismo las
    // trompetas"). Sostienen al 85 % del pico mientras dura la nota (isSustainedSample,
    // abajo) y luego caían al release GENÉRICO de 50-120 ms: un fuelle o un soplido que
    // se apaga en 0,1 s es un tijeretazo, no un final. La misma cura que el nylon el 08-06.
    // 180-300 ms, proporcional a la nota: el pah corto sigue corto, la tenida respira.
    // Knob: window.SUSTAINED_RELEASE_SEC (fija la cola); =false vuelve a la genérica.
    const esFamiliaQueSostiene = /(trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|brass|flute|ney|clarinet|sax|saxophone|recorder|oboe|bassoon|violin|cello|viola|string|erhu|accordion|organ|harmonica|bagpipe|mizmar|zurna)/
      .test(String(activeRealBank || "")) && !/bass/.test(String(activeRealBank || ""));
    const sustainedReleaseFijo = Number.isFinite(Number(window.SUSTAINED_RELEASE_SEC))
      ? Math.max(0.05, Math.min(0.8, Number(window.SUSTAINED_RELEASE_SEC))) : null;
    const sampleReleaseTail = (ligadoDeArco || (esGaitaDeFuelle && articulation !== 'staccato'))
      ? 0.05                                   // la ligada sostiene hasta el final: la siguiente del arco (o del fuelle) la releva
      : esCuerdaPulsadaAcustica
      ? (nylonRelease !== null ? nylonRelease : Math.max(0.20, Math.min(0.45, (endAt - time) * 0.40)))   // techo 0.35→0.45: con la campana nueva la cola respira (oído "sin vibración")
      : esBancoBajoRing
      ? Math.max(0.25, Math.min(0.45, (endAt - time) * 0.45))
      : (esFamiliaQueSostiene && window.SUSTAINED_RELEASE_SEC !== false)
      ? (sustainedReleaseFijo !== null ? sustainedReleaseFijo : Math.max(0.18, Math.min(0.30, (endAt - time) * 0.5)))
      : Math.max(0.05, Math.min(0.12, (endAt - time) * 0.18));
    // Sustain level balanceado para mejor integración en la mezcla
    // El trim de banco también en el SUSTAIN: en los sostenidos (strings) el
    // cuerpo de la nota vive aquí, no en el pico — sin esto el trim no se oiría.
    let sustainLevel = sostenDeLaNota * sueloDeVolumen(trackVolume) * harpNoteCompensation * bankLoudnessTrim * rhythmCompTrim * objetivoGeneroTrim;
    // VIENTO/METAL/CUERDA FROTADA = instrumentos SOSTENIDOS: la nota se mantiene a cuerpo
    // casi pleno mientras suena, NO decae a ~1/3 del pico como percusión ni se apaga como
    // una cuerda pulsada. Eso es lo que hace que "suene a alguien SOPLANDO una trompeta/
    // flauta" y no a un golpe seco ("aplastada/ahogada"). Subimos el sustain cerca del
    // pico de ataque para estas familias.
    // + erhu (2026-10-26, el usuario: «el erhu se oye muy bajo y queda tapado»): es de ARCO y no estaba en la lista —
    // cada nota caía al sostenido genérico (~1/3 del pico) y se cortaba en 50-120 ms, como una cuerda pulsada.
    const isSustainedSample = /(trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|brass|flute|ney|clarinet|sax|saxophone|recorder|oboe|bassoon|violin|cello|viola|string|erhu|accordion|organ|harmonica|bagpipe|mizmar|zurna)/
      .test(String(activeRealBank || ""));
    if (isSustainedSample) {
      sustainLevel = Math.max(sustainLevel, samplePeak * 0.85);
    }
    // El BAJO no es percusión: la nota debe sostener cuerpo (un eléctrico decae
    // lento). Con el sustain genérico (~0.18×vel×vol) la nota moría enseguida y
    // la línea de bajo perdía casi toda su energía media → inaudible. 0.6 del
    // pico = pulso largo natural, sin convertirlo en pad. Knob: BASS_SUSTAIN_RATIO.
    if (isBassSample) {
      const bassSustainRatioRaw = Number(window.BASS_SUSTAIN_RATIO);
      // 0.6→0.75 validado a oído (2026-07-08): el CC0 moría en el ataque
      // ("golpe y muere"); con más sustain la nota tiene cuerpo de bajo.
      const bassSustainRatio = Number.isFinite(bassSustainRatioRaw)
        ? clamp(bassSustainRatioRaw, 0.2, 0.95)
        : 0.75;
      sustainLevel = Math.max(sustainLevel, samplePeak * bassSustainRatio);
    }
    if (isFlamencoGuitarSample) {
      sustainLevel = Math.min(sustainLevel, samplePeak * 0.34);
    }

    // TRAZEO POR NOTA: la descomposición del pico. samplePeak es (salvo el suelo 0.15)
    // el producto de base.punch × velocidad × nota.aguda × fader × makeup.banco ×
    // comp.arpa × trim.banco × trim.comping; y velocidad a su vez = vel×artic×banco
    // (las columnas "↳" son sus componentes, informativas, no multiplicandos extra).
    // Si se añade un multiplicador nuevo al pico y no se apunta aquí, la sonda MIENTE:
    // mantener las dos listas juntas.
    if (window.TrazaNota && window.TrazaNota.activa === true) {
      window.TrazaNota.registrar({
        ruta: "sample",
        pista: requestedTrackId,
        fuente: String(activeRealBank || "?"),
        midi,
        tiempo: time,   // la hora a la que SUENA (ver la ruta synth)
        pico: samplePeak,
        sustain: sustainLevel,
        // Estirado (2026-08-23): lo que decide si "la nota se estira" — rate de lectura,
        // si entra en bucle y cuánta nota se pide frente a cuánto sample hay.
        rate,
        loop: source.loop === true,
        duracionNota: noteDuration,
        sampleDisponible: sampleAvailableDuration,
        factores: Object.assign({
          "base.punch": 0.56 + punch * 0.10,
          "velocidad": velocidadDelPico, "banco.tras.suelo": bancoTrasElSuelo,
          "↳vel.entrada": velocity,
          "↳vel.articulación": articulationCfg.velocityMul,
          "↳vel.banco": bankGain,
          "nota.aguda": 1 - noteNorm * 0.03,
          "fader": sueloDeVolumen(trackVolume),
          "makeup.banco": realBankMakeup,
          "comp.arpa": harpNoteCompensation,
          "trim.banco": bankLoudnessTrim,
          "trim.comping": rhythmCompTrim,
          "objetivo.género": objetivoGeneroTrim,
        }, factoresDeEntrada || {}),
      });
    }

    gain.gain.setValueAtTime(0.0001, time);
    // Attack: subir al pico
    gain.gain.exponentialRampToValueAtTime(samplePeak, time + attack);
    // Decay: bajar suavemente al nivel de sustain (más largo que antes)
    gain.gain.exponentialRampToValueAtTime(Math.max(sueloEnvolvente, sustainLevel), time + attack + sampleDecay);
    // Sustain: mantener nivel hasta cerca del final — pero una nota larga sostenida
    // NO es una meseta: el intérprete APOYA (leve crescendo hacia el corazón de la
    // nota) y AFLOJA antes de soltar. Ese micro-arco (±0.5 dB) es gran parte de la
    // diferencia entre "sample disparado" y "alguien tocando". Solo familias
    // sostenidas con cuerpo (>0.45s de hold); percusivos/bajo no se tocan.
    const holdStartArc = time + attack + sampleDecay;
    const holdEndArc = Math.max(holdStartArc, endAt - sampleReleaseTail);
    // En modo SUEÑO la nota QUIETA es la que duerme: sin apoyo dinámico (el
    // gesto "vivo" despierta — oído 2026-07-10).
    const esModoSueno = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
    const breathArcEligible = !esModoSueno
      && isSustainedSample && !isBassSample && (holdEndArc - holdStartArc) > 0.45;
    // ALIENTO: el arco de ±0,5 dB se queda corto para un soplador (2026-08-03, tras
    // "¿tocan ya como profesionales?"). Un saxofonista o un trompetista mueven VARIOS
    // decibelios dentro de una nota larga: entran por debajo del cuerpo, florecen hacia
    // el centro y aflojan al soltar — el aire no es un interruptor. Se les da un arco de
    // TRES puntos con ~2,5 dB de recorrido, casi todo hacia ABAJO: solo +0,7 dB por
    // encima del nivel actual (no añade pico ni riesgo de saturación) y hasta −1,9 dB
    // por debajo, que es donde vive la expresión. Cuerda, órgano y acordeón se quedan
    // con el arco validado de antes. Knob: window.BREATH_DYNAMIC_ARC = false.
    const esInstrumentoDeAliento = /(trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|brass|flute|ney|nay|clarinet|sax|saxophone|recorder|oboe|bassoon|mizmar|zurna|duduk|kawala|kaval|shakuhachi|panflute|whistle)/
      .test(String(activeRealBank || ""));
    const arcoDeAliento = breathArcEligible && esInstrumentoDeAliento
      && window.BREATH_DYNAMIC_ARC !== false;
    if (arcoDeAliento) {
      const nivelBase = Math.max(sueloEnvolvente, sustainLevel);
      const largoDelHold = holdEndArc - holdStartArc;
      // Entra por debajo del cuerpo (la columna de aire todavía se está formando)…
      const entradaMul = 0.80 + AzarDeAudio.tirar() * 0.06;
      // …florece pasado el centro…
      const floracionEn = holdStartArc + largoDelHold * (0.5 + AzarDeAudio.tirar() * 0.18);
      const floracionMul = 1.04 + AzarDeAudio.tirar() * 0.05;
      // …y afloja al soltar el aire.
      const cierreMul = 0.78 + AzarDeAudio.tirar() * 0.07;
      gain.gain.exponentialRampToValueAtTime(nivelBase * entradaMul, holdStartArc + largoDelHold * 0.12);
      gain.gain.exponentialRampToValueAtTime(nivelBase * floracionMul, floracionEn);
      gain.gain.exponentialRampToValueAtTime(nivelBase * cierreMul, holdEndArc);
    } else if (breathArcEligible) {
      const swellPeakAt = holdStartArc + (holdEndArc - holdStartArc) * (0.45 + AzarDeAudio.tirar() * 0.2);
      const swellMul = 1.05 + AzarDeAudio.tirar() * 0.05;   // apoyo: +0.4..0.8 dB en el corazón
      const settleMul = 0.90 + AzarDeAudio.tirar() * 0.05;  // afloja antes del release
      gain.gain.exponentialRampToValueAtTime(Math.max(sueloEnvolvente, sustainLevel) * swellMul, swellPeakAt);
      gain.gain.exponentialRampToValueAtTime(Math.max(sueloEnvolvente, sustainLevel) * settleMul, holdEndArc);
    } else {
      // RAMPA PLANA, no setValueAtTime (2026-09-26): suena igual —del sustain al mismo sustain—, pero así
      // TODA la nota queda cubierta por rampas. El corte monofónico (más abajo) congela el volumen con
      // cancelAndHoldAtTime, y eso solo sostiene el valor real si a esa hora hay una rampa en marcha: con
      // un setValueAtTime aquí, una nota nueva que cayera en el sostenido empezaba el cierre desde el final
      // del decay, no desde su instante.
      gain.gain.linearRampToValueAtTime(
        Math.max(sueloEnvolvente, sustainLevel),
        Math.max(time + attack + sampleDecay, endAt - sampleReleaseTail),
      );
    }
    // Release: exponencial hasta valor muy bajo, luego lineal a cero absoluto para evitar clicks
    const releaseFloor = Math.max(sustainLevel * 0.01, 0.00001);
    gain.gain.exponentialRampToValueAtTime(releaseFloor, Math.max(time + attack + sampleDecay + 0.001, endAt - 0.003));
    gain.gain.linearRampToValueAtTime(0, endAt);
    lfoOsc.type = "sine";
    lfoOsc.frequency.setValueAtTime(state.instrumentLfoRate, time);
    // FIX BUG 5: Reducir LFO en samples reales para evitar wah involuntario
    // Antes: depth * 1200 causaba modulación antinatural en instrumentos acústicos
    // Ahora: depth * 150 es sutil, solo añade ligera vida sin efectos obvios
    let lfoDepthForSample = state.instrumentLfoDepth * (realGuitarMode ? 45 : 150);
    // FIDDLE FOLK (07-21, "el celta suena a violín clásico, no a fiddle de sesión"): el
    // fiddle irlandés toca casi SIN vibrato — ataque seco y directo, no el vibrato
    // continuo del violín orquestal. Es LO que más separa el sample VSCO de una sesión.
    // En celta con violín, reducir el LFO al mínimo.
    if ((/^(celtic|celta)/.test(String(state.autoComposerGenre || '').toLowerCase()))
        && /(violin|fiddle)/.test(String(activeRealBank || ''))) {
      lfoDepthForSample *= 0.2;
    }
    lfoDepth.gain.setValueAtTime(lfoDepthForSample, time);
    // VOZ ECONÓMICA (radio en niveles degradados): el LFO de vibrato corre TODA la
    // nota y es de lo más caro por voz; sin conectar ni arrancar cuesta ~0 y el
    // vibrato es inapreciable en esos niveles. Knob: window.__VOZ_ECONOMICA.
    if (!window.__VOZ_ECONOMICA) {
      lfoOsc.connect(lfoDepth);
      lfoDepth.connect(filter.frequency);
    }

    // VIBRATO POR NOTA para instrumentos de aliento/caña (ney, flauta, clarinete,
    // sax, mizmar, gaita...). Esos bancos tienen UNA sola muestra por zona y sin
    // velocity layers → sin vibrato sonaban "siempre igual" (el "u u u u" del ney y
    // la flauta de banda). Un LFO de pitch DEDICADO, con rate/profundidad/retardo
    // ALEATORIOS por nota y entrada progresiva (la nota empieza recta y "florece"
    // pasado un retardo), da expresión de intérprete sin necesitar más samples. Se
    // suma sobre source.detune (encima del maqamCents/glide ya programados).
    const leadBankLower = String(activeRealBank || "").toLowerCase();
    const breathyWindBank = /(ney|nay|kawala|kaval|flute|recorder|clarinet|sax|oboe|mizmar|zurna|bagpipe|gaita|duduk|shakuhachi|panflute|pan-flute|whistle)/   // +gaita (check:gemelas 08-28: estaba en su gemela isBreathyWindSample y no aquí)
      .test(leadBankLower);
    // Metales: la trompeta/trombón sin vibrato y en bucle de sostenido sonaban
    // "a cuerda, sin vida". El vibrato de jazz es algo más ancho y entra rápido.
    const brassBank = /(trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|brass)/.test(leadBankLower);
    // La trompeta VSCO es "susvib" → YA trae vibrato grabado en la muestra. Añadir un LFO
    // de vibrato encima la hace ONDEAR DOBLE (warble). Para esos bancos, sin vibrato
    // añadido. (El trombón VSCO es "Sustain" sin vibrato → sí lo recibe, le da vida.)
    const hasBakedVibrato = /(trumpet|cornet|flugelhorn|fluegelhorn)/.test(leadBankLower);
    // FLAUTA DE PICO Y WHISTLE (11-03, el usuario en celta: «la flauta a veces desafina»): el banco `flute` son
    // grabaciones de flauta de pico (Recorder-*) y entraba en la rama genérica de vientos, ±12-30 cents a 5-6 Hz
    // tras 0,12-0,35 s. Una flauta de pico apenas mueve la altura con el aliento (el soplo mueve el volumen) y
    // en el folk la nota va recta: ±30 c en las notas largas se oye como desafinar «a veces». Tope ±6 c.
    const flautaDePico = /^(flute|recorder|whistle|tin-whistle|low-whistle)$/.test(leadBankLower);
    // FIDDLE CELTA: el violín/cello del folk atlántico es el protagonista que "llora", pero los
    // bancos de CUERDA no entran en breathyWindBank/brassBank → salían SIN vibrato añadido (a
    // violín clásico recto, inexpresivo). Les damos el MISMO vibrato expresivo (onset tardío +
    // bloom, que por su retardo solo florece en las notas LARGAS — las cortas acaban antes) con
    // carácter de fiddle (algo más lento y ancho). SOLO en celta (otros géneros con cuerda no se
    // tocan, para no meter vibrato a una sección orquestal). Flag window.CELTA_FIDDLE_VIBRATO.
    // V2 (2026-07-09): el violín/cello SOLISTA también canta FUERA del folk (jazz,
    // orchestral lead, gypsyswing...) — solo el solista; la sección de fondo
    // (isSupportPadVoice) y el banco 'strings-ensemble' siguen rectos.
    // …PERO NO CERO (2026-10-15, el usuario: «¿les falta como resonancia o vibración?»). El banco Iowa viene RECTO
    // (±1-4 cents), así que la regla de arriba dejaba el fiddle de danza como un tono inmóvil. La referencia que el
    // usuario midió el 10-10 («30 Different Fiddle Styles») vibra en 1 de cada 4 notas LARGAS, lento (~4,7 Hz) y
    // estrecho. Eso: solo notas de 0,3 s o más, una de cada tres, ±7-11 cents y entrando tarde.
    // Medido (vara oido:fiddle, % de notas con vibrato): Cape Breton 22 %, 30 estilos 37 %, old-time 0 %; nuestro
    // reel 8 % → 27 %. El BLUEGRASS se queda recto: su pariente, el old-time, no vibra (la decisión del 10-11 era buena).
    // Knob: window.FIDDLE_DANZA_VIBRA = false (danza recta, como antes).
    const esDanzaCelta = generoDelInterprete === "celtic"
      && window.CELTA_VIBRATO_EN_DANZA !== true
      && !(typeof window.celtaMeter === "function" && window.celtaMeter() === "free");
    const vibratoDeDanzaCelta = !isSupportPadVoice
      && esDanzaCelta
      && window.FIDDLE_DANZA_VIBRA !== false
      && /(violin|fiddle)/.test(leadBankLower)
      && Number(duration) >= 0.3
      // 1 de cada 3 → 8 de cada 10 (2026-10-26, usuario: «no suenan bien los violines, parece como una gaita… y sin
      // vibra»). Medido en un reel: notas largas de 300-970 ms clavadas a ±0 cents — el banco Iowa no vibra, así que
      // las dos de cada tres sin vibrato eran un tono inmóvil, que es exactamente lo que suena a gaita.
      && AzarDeAudio.tirar() < 0.8;
    const celticStringBank = vibratoDeDanzaCelta || !isSupportPadVoice
      && !(typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode())   // sueño: el cello NO warblea
      && (generoDelInterprete === "celtic"
        // EL FIDDLE DE DANZA NO VIBRA (2026-09-11, referencia del usuario: "ausencia de vibrato como norma
        // estilística"). En reels, jigs, polcas y strathspeys el violín irlandés/escocés toca recto: la vida está
        // en los adornos, el lilt y el arco. El vibrato queda para el aire lento (metro 'free': sean-nós, lament).
        // Knob: window.CELTA_VIBRATO_EN_DANZA = true lo devuelve a todas las caras.
        ? (/(violin|fiddle|cello|viola|string)/.test(leadBankLower)
          && (window.CELTA_VIBRATO_EN_DANZA === true
            || (typeof window.celtaMeter === "function" && window.celtaMeter() === "free")))
        // …Y EL DE BLUEGRASS TAMPOCO (2026-10-11, «30 Different Fiddle Styles»: el vídeo vibra en 1 de cada 4 notas
        // largas, nuestro bluegrass en 2 de cada 3). El breakdown se toca recto; la vida está en el arco y los slides.
        : (/(violin|fiddle|cello|viola)/.test(leadBankLower) && !(window.FiddleDeBluegrass?.activo?.())));
    const flamencoGuitarVibrato = isFlamencoGuitarSample && Number(duration) >= 0.22;   // (knob inlinado el 2026-10-17: tres meses)
    // VIBRATO DEL BAJISTA (2026-09-07, técnicas de bajo): la nota LARGA del bajo de cuerda
    // (eléctrico, contrabajo, fretless) no se queda quieta — el dedo oscila un poco al
    // sostenerla. Estrecho (5-9 cents), lento (4,5-5,5 Hz), tarda en entrar (0,3 s: solo
    // florece en notas de más de medio segundo) y no en todas (mitad): un bajista no vibra
    // cada blanca. Géneros donde el bajo canta; nunca en el 808/sub ni en slap/muted (el
    // apagado no sostiene).
    const bassVibrato = (/(bass-electric$|bass-electric-real|bass-finger-kar|bass-pick-kar|upright-bass|double-bass|fretless)/.test(String(activeRealBank || '').toLowerCase()))
      && !/(slap|muted|ghost|stac)/.test(String(activeRealBank || '').toLowerCase())
      && /^(blues|soul|rnb|gospel|jazz|bossanova|reggae|acustico|gypsyswing|country|chillout|lofi)$/.test(activeGenreLower)
      && Number(duration) >= 0.55
      && AzarDeAudio.tirar() < 0.5;
    let vibratoOsc = null;
    let vibratoDepth = null;
    ({ vibratoOsc, vibratoDepth } = vibratoDeLaVoz({ flautaDePico, breathyWindBank, brassBank, celticStringBank, flamencoGuitarVibrato, bassVibrato, hasBakedVibrato, vibratoOsc, stable, vibratoDeDanzaCelta, noteNorm, duration, time, vibratoDepth, source, esViolinSolista: celticStringBank && /(violin|fiddle|viola)/.test(leadBankLower),
      clarineteQueCanta: /clarinet/.test(leadBankLower) && /^(balkan|balkanbeats|gypsyswing|jazz|asiandub|bossanova)$/.test(activeGenreLower) }));
    // El remate escrito de la sección de metales (caída o subida al soltar, en bloque): seccion-de-metales.js.
    if (options.remate && !(Number(options.bendUpCents) > 0) && !meendIndio && !arabicGlide && !portamentoEscrito) {
      window.SeccionDeMetales?.tocarRemate(source.detune, { tipo: options.remate, tiempo: time, duracion: duration, finDeNota: endAt,
        centsBase: (maqamCents || 0) + (options._sectionVoice && Number.isFinite(options._sectionDetuneCents) ? options._sectionDetuneCents : 0) });
    }

    // EL ARCO QUE RESPIRA (2026-10-11): el timbre del violín solista se mueve dentro de la nota (arco-del-violin.js).
    const presionDelArco = window.ArcoDelViolin
      ? window.ArcoDelViolin.presionDelArco(audioCtx, { banco: activeRealBank, esApoyo: isSupportPadVoice, tiempo: time, duracion: duration, vibratoEnCents: vibratoDepth })
      : null;
    if (presionDelArco) presionDelArco.connect(filter);
    // EL TEMBLOR DEL ARCO (2026-11-12): altura y nivel que se mueven como con un arco de verdad (arco-del-violin.js).
    const temblorDelArco = window.ArcoDelViolin && typeof window.ArcoDelViolin.temblorDelArco === 'function'
      ? window.ArcoDelViolin.temblorDelArco(audioCtx, { banco: activeRealBank, esApoyo: isSupportPadVoice, tiempo: time, duracion: duration, detune: source.detune })
      : null;
    if (temblorDelArco) temblorDelArco.connect(presionDelArco || filter);
    const entradaDelFiltro = temblorDelArco || presionDelArco || filter;
    if (gananciaDelTreble) {
      source.connect(gananciaDelTreble);
      gananciaDelTreble.connect(entradaDelFiltro);
    } else {
      source.connect(entradaDelFiltro);
    }
    // Sub-cadenas de timbre por voz (brass/bass/trumpet/sax): se recolectan para
    // desconectarlas en onended, como guitarAmpNodes. Sin esto quedaban como isla
    // colgando entre filter y pan (el onended ya corta ambos extremos, pero conviene
    // desconectar cada nodo explícitamente, como el resto del archivo).
    const sampleFxNodes = [];
    if (presionDelArco) sampleFxNodes.push(presionDelArco);
    if (temblorDelArco) sampleFxNodes.push(temblorDelArco);
    if (gananciaDelTreble) sampleFxNodes.push(gananciaDelTreble);
    // METAL: saturación suave para el FILO metálico (zumbido del labio). Se empuja la
    // señal al waveshaper (drive) y se compensa el nivel; añade armónicos en medios-
    // agudos = "metal" sin brillo agudo artificial. Solo para metales.
    const useBrassSaturation = (isBrassSample || brassBank)
      && !isJazzTrumpetSample
      && !isRealTrumpetSample
      && typeof getBrassSaturationCurve === "function";
    cadenaDeEfectosDeLaMuestra({ useBrassSaturation, filter, pan, sampleFxNodes, isBassSample, activeRealBank, esVozDeFiddle, esColinaDelPuente, esFiddleDeApoyo, esParcheDelBanjo, isRealTrumpetSample, velocity, sampleBankLower, isFlamencoGuitarSample, guitarraDelAlmaConPresencia, domaAgudosCuerdaOn, alturaDeCuerda, brilloDeLaMuestra });
    pan.connect(gain);
    // Guitarra eléctrica real → ampli por voz (Marshall con sustain); resto → bus.
    const ampCtx = (typeof audioCtx !== 'undefined' && audioCtx) ? audioCtx : null;
    // voiceDrive = drive calibrado para ESTE amp (preamp 1+d/24). El campo `drive`
    // del tono está calibrado para el saturador GLOBAL de los synths y quedó
    // rebajado (~28-42) → aquí dejaba la guitarra casi limpia ("suena a country").
    const songAmpTone = state.autoComposerAmpTone || null;
    let ampDrive = (songAmpTone && Number.isFinite(songAmpTone.voiceDrive))
      ? songAmpTone.voiceDrive
      : ((songAmpTone && Number.isFinite(songAmpTone.drive)) ? songAmpTone.drive : 60);
    // RAMPA DE DRIVE en cambio de género: interpolar desde el drive saliente durante
    // ~2.5s para que el material aún sonando no reciba el drive nuevo de golpe
    // ("la rítmica peta al cambio" ska→hardrock).
    // EL PEDAL por sección (guitar-amp-tone.js): más drive en estribillo y solo, limpio en
    // el verso. Antes de la rampa, para que el cambio de sección entre suave como un tono nuevo.
    if (typeof window.driveConPedalDeSeccion === 'function') ampDrive = window.driveConPedalDeSeccion(ampDrive);
    const AMP_RAMP_MS = 2500;
    const rampElapsed = performance.now() - (Number(window.__ampToneAppliedAt) || 0);
    // Offline (radio) sin rampa: mide reloj de PARED y un trozo se compone en milisegundos →
    // el progreso se quedaba en ~0 y la guitarra del género nuevo sonaba con el drive del
    // anterior durante todo el trozo (cazado 2026-08-22 con el pedal, misma causa aquí).
    // (nombre propio: `esRenderOffline` ya es una FUNCIÓN de este archivo y sombrearla con
    // una const rompía cada paso del planificador en radio — cazado 2026-08-22.)
    const rampaSinEfectoOffline = !!(ampCtx && typeof ampCtx.startRendering === 'function');
    if (!rampaSinEfectoOffline && Number.isFinite(window.__prevAmpVoiceDrive) && rampElapsed >= 0 && rampElapsed < AMP_RAMP_MS) {
      const rampProgress = rampElapsed / AMP_RAMP_MS;
      ampDrive = window.__prevAmpVoiceDrive + (ampDrive - window.__prevAmpVoiceDrive) * rampProgress;
    }
    // NO MODULAR ampDrive POR NOTA (probado y revertido 2026-08-18). Ante el "las guitarras
    // no parecen reales" parece obvio atacar aqui. (Aquella nota decia que el manifest
    // declaraba "velLow 1 / velHigh 127, UNA capa para toda la dinamica": eso ya no es
    // cierto — el banco Karoryfer trae TRES capas, p 1-42 / mf 43-84 / f 85-127.)
    // Dos razones por las que NO es el sitio:
    //   1. El amp es COMPARTIDO POR PISTA y cachea su drive (getSharedGuitarVoiceAmp
    //      reescribe la curva del WaveShaper si el drive cambia >3). Modularlo por nota
    //      haria que cada nota reescribiera la curva de TODA la pista, cambiando el timbre
    //      de las notas que aun estan sonando: churn, no expresividad.
    //   2. La dinamica de pua YA EXISTE por la no linealidad. La velocity escala la senal
    //      que ENTRA al saturador, asi que una nota fuerte ya satura mas. Medido A/B con
    //      eval:pua (misma nota suave y fuerte, nivel igualado): distancia espectral 0,279
    //      SIN tocar nada. El arreglo la dejaba en 0,258, o sea ni mejor ni peor — ruido.
    const reverbSendForAmp = (typeof instrumentReverbSend !== 'undefined') ? instrumentReverbSend : null;
    let guitarAmpNodes = [];
    // Nodos del DOBLAJE estéreo de guitarra (FASE 6, opt-in): 2ª voz detuneada+paneada.
    // Se recolectan aquí y se limpian en source.onended junto al resto (sin fugas).
    const guitarDoubleNodes = [];
    // Drive con que se amplificó la voz principal (lo replica el doblaje); -1 = no hubo amp.
    let guitarVoiceDriveUsed = -1;
    // EL BANCO CAMBIÓ Y EL INTERRUPTOR NO (2026-08-25, oído: "las guitarras eléctricas
    // suenan extrañas"). La regla de abajo —"la distorsionada ya trae distorsión de
    // fábrica, así que sin ampli por voz"— describía el mundo anterior al 2026-08-04,
    // cuando `guitar-electric` era la FreePats FSBS *distorted*. Ese día el banco pasó a
    // ser la Höfner hollowbody de Karoryfer, y su propia ficha en instruments-real.js lo
    // dice con todas las letras: "Limpia a propósito: el carácter de rock/metal lo pone el
    // ampli por voz con el drive del género". Pero aquí siguió excluida, así que caía en la
    // rama del CABINET, pensada para lo que ya viene distorsionado:
    //   cabDrive = min(ampDrive · 0,2, GUITAR_CAB_DRIVE_CAP=10)
    // Con eso, metal (voiceDrive 82-112), hardrock (62-88), punk (60-84) y rock (52-74)
    // recibían TODOS exactamente el mismo drive 10 — el ampli por género quedaba aplanado
    // a una constante, y 10 está a un paso del 6 que el propio comentario de esa rama
    // describe como "limpio-twang (suena a country)". Una hollowbody limpia tocando riffs
    // de metal con crunch de 10: eso es lo que se oía.
    // El riesgo clásico de esta rama —doble distorsión— aquí no aplica: el sample ya NO
    // trae distorsión que doblar. Y el tope de acordes de más abajo (45 para rhythm/chord)
    // se calibró justamente para este mundo, midiendo power chords a voiceDrive 112: hasta
    // hoy nunca se ejecutaba.
    // Knob: window.GUITAR_REAL_AMP = false → vuelve al cabinet de antes; = true fuerza el
    // ampli en cualquier banco de guitarra real (como hasta ahora).
    const bancoLimpioKaroryfer = activeRealBank === "guitar-electric" || isCleanElectric;
    const wantVoiceAmp = window.GUITAR_REAL_AMP === true
      || (bancoLimpioKaroryfer && window.GUITAR_REAL_AMP !== false);
    // El trim POR VOZ tiene que ir POST-amp (el compresor del ampli se come los recortes
    // pre-amp: la lección del bass 7:1). rhythmCompTrim ya seguía esa regla; la corrección
    // de la tabla objetivo (objetivo.género) también — medido 2026-07-31: funk colchón −6 dB
    // aplicados en samplePeak = −1 dB reales tras el ampli de la guitarra limpia.
    const trimPorVozPostAmp = rhythmCompTrim * objetivoGeneroTrim;
    // Amp COMPARTIDO por pista (ver getSharedGuitarVoiceAmp): las voces se enchufan a la
    // cadena persistente en vez de montar 11 nodos por nota. Si el compartido no está
    // disponible (knob apagado, fallo de creación), se cae al amp por voz clásico.
    let ampCompartidoDeVoz = null;
    // El filtro de envolvente del funk (src/audio/filtro-de-envolvente.js): si toca, la voz sale por su paso bajo que se abre
    // con la fuerza de la nota; si no, es la misma `gain`. Solo cambia por dónde sale: la envolvente de la voz sigue en `gain`.
    const vozConEnvolvente = window.FiltroDeEnvolvente ? window.FiltroDeEnvolvente.insertar(ampCtx, gain, { banco: activeRealBank, cuando: time, velocidad: velocity }) : gain;
    ({ ampCompartidoDeVoz, guitarAmpNodes, guitarVoiceDriveUsed } = ampliDeGuitarraDeLaVoz({ realGuitarMode, ampCtx, wantVoiceAmp, ampDrive, requestedTrackId, reverbSendForAmp, trimPorVozPostAmp, ampCompartidoDeVoz, gain: vozConEnvolvente, isBassSample, activeRealBank, guitarDoubleNodes, guitarAmpNodes, guitarVoiceDriveUsed }));

    // ────────────────────────────────────────────────────────────────────────
    // DOBLAJE ESTÉREO DE GUITARRA (FASE 6) — activo en los géneros de generosGuitarraDoblada.
    // Una guitarra mono central suena "single", no a "muro" de banda. El doblaje
    // genera UNA 2ª voz a partir del MISMO sample, detuneada ±6-10 cents y paneada al
    // lado OPUESTO de la voz principal → ancho estéreo de doble-tracking real (cada
    // toma con su micro-desafine es lo que hace "pared" de guitarras).
    //   - Solo en notas de RIFF/ACORDE de guitarra de banda, NO en solos de lead
    //     (un solo doblado suena "flanger"/artificial; el ancho es para la rítmica).
    //   - Acotado por COSTE: duplica nodos por nota en un camino caliente (ver abajo).
    //   - Acotado a UNA voz extra (la forma más simple y segura de cablear).
    // Limpieza: TODOS sus nodos van a guitarDoubleNodes → disconnect en source.onended.
    let guitarDoubleSource = null;
    // La ganancia del doblaje, fuera del try: el corte de la solista ligada la apaga junto a la principal.
    let guitarDoubleGain = null;
    // MURO DE GUITARRAS (07-24, "siguiente escalón"): la maquinaria de doble-tracking ya existía
    // pero estaba OFF por defecto (opt-in por coste). En rock/metal/punk la rítmica REAL es doble-
    // tracked (dos tomas a izquierda/derecha) — un solo sample suena fino y de pega. La encendemos
    // por defecto SOLO en géneros de rock y SOLO en desktop (el móvil ya va justo de voces; el
    // doblaje duplica nodos por nota en un camino caliente). Mismo criterio que la sección: el
    // solista NO se dobla (lead/solo/melody, más abajo). En flamenco/jazz/funk la guitarra es UNA
    // (solista o comping limpio) → no están en el set, no se doblan.
    const generosGuitarraDoblada = new Set(['rock', 'metal', 'punk', 'hardrock', 'grunge', 'indie', 'pop', 'poprock', 'funkrock', 'postpunk', 'emo', 'postrock', 'stonerrock']);
    const guitarDoubleEnabled = realGuitarMode && ampCtx && guitarVoiceDriveUsed >= 0
      && !enMovilParaSeccion && generosGuitarraDoblada.has(sampleGenreLower);
    // La voz principal solista NO se dobla (lead/solo/melody); sí la rítmica/riff/acordes.
    const isLeadGuitarVoice = /(lead|solo|melody)/.test(requestedTrackId);
    // Al soltar, la mano apaga la cuerda (Emily, rítmica y acordes; la solista ligada se corta sola): suelta-de-cuerda.js.
    if (sueltasDeLaZona && ampCompartidoDeVoz && !isLeadGuitarVoice && window.SueltaDeCuerda) window.SueltaDeCuerda.programar({ contexto: audioCtx, sueltas: sueltasDeLaZona, destino: ampCompartidoDeVoz.input, inicio: time, fin: endAt, cola: sampleReleaseTail,
      ritmo: rate * (1 + rateJitter), detuneCents: maqamCents || 0, nivelDeLaNota: samplePeak, paneo: pan.pan.value, articulacion: articulation, pista: requestedTrackId, drive: guitarVoiceDriveUsed });
    // DOS TOMAS, UNA A CADA LADO Y CADA UNA CON SU AMPLI (2026-11-10, detector de guitarra, 2.ª
    // vuelta). Con otra toma real, el doble ya iba a ±0,85, pero la principal se quedaba en el pan
    // de su rol (+0,18 en hard rock: casi en el centro) y las dos entraban al MISMO ampli: en cada
    // canal el saturador veía la suma de las dos tomas y las distorsionaba juntas, un coro sucio en
    // vez de dos pasadas. En un disco cada toma va a un lado y por su ampli. Aquí: la principal al
    // extremo contrario (misma apertura que el doble) y el doble por una cadena propia con el mismo
    // drive (una cadena más por pista rítmica, no por nota).
    let ampDelDoble = ampCompartidoDeVoz;
    if (guitarDoubleEnabled && !isLeadGuitarVoice && window.GUITARRA_DOBLE_DE_OTRA_TOMA !== false && otraToma && otraToma.buffer) {
      const APERTURA_DE_LAS_TOMAS = 0.85;
      pan.pan.value = (pan.pan.value <= 0 ? -1 : 1) * APERTURA_DE_LAS_TOMAS;
      if (ampCompartidoDeVoz) ampDelDoble = getSharedGuitarVoiceAmp(ampCtx, 'g:' + requestedTrackId + ':toma2', guitarVoiceDriveUsed, instrumentOutSum || instrumentBus, reverbSendForAmp, trimPorVozPostAmp) || ampCompartidoDeVoz;
    }
    ({ guitarDoubleSource, guitarDoubleGain } = dobleDeGuitarra({ sampleCutoff, palmaSobreLaCuerda, velocity, otraToma, centsDeLaMuestra, guitarDoubleEnabled, isLeadGuitarVoice, sampleBuffer, rate, rateJitter, time, maqamCents, source, samplePeak, attack, sueloEnvolvente, sustainLevel, sampleDecay, endAt, sampleReleaseTail, releaseFloor, pan, guitarDoubleNodes, ampCompartidoDeVoz: ampDelDoble, ampCtx, guitarVoiceDriveUsed, reverbSendForAmp, trimPorVozPostAmp, guitarDoubleSource, guitarDoubleGain }));
    // La traza cuenta el doble: con otra toma real o la misma muestra desafinada, a qué pan y si
    // comparte ampli (el detector de guitarra 11-10 pregunta por el doblado; sin esto no se ve).
    if (guitarDoubleSource && window.TrazaNota && window.TrazaNota.activa === true) {
      window.TrazaNota.registrar({ ruta: "doble", pista: requestedTrackId, fuente: String(activeRealBank || "?"), toma: (window.GUITARRA_DOBLE_DE_OTRA_TOMA !== false && otraToma && otraToma.buffer) ? "otra" : "misma", panPrincipal: Number(pan.pan.value.toFixed(2)), ampCompartido: !!ampCompartidoDeVoz, ampPropioDelDoble: !!(ampDelDoble && ampDelDoble !== ampCompartidoDeVoz) });
    }
    const startAt = time + (stable ? 0 : humanize * (AzarDeAudio.tirar() * 0.012));
    // FIX: Validar que todos los valores de tiempo sean finitos antes de iniciar
    if (!Number.isFinite(startAt) || !Number.isFinite(offset) || !Number.isFinite(time) || !Number.isFinite(endAt)) {
      console.warn('[triggerInstrumentOneShotAt] Valores de tiempo inválidos:', { startAt, offset, time, endAt });
      try { source.disconnect(); } catch {}
      try { lfoOsc.disconnect(); } catch {}
      try { filter.disconnect(); } catch {}
      try { pan.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
      // El doblaje se construyó antes de validar el timing: limpiarlo también aquí
      // (su source nunca llega a start(), pero sus nodos quedarían colgando).
      if (guitarDoubleSource) { try { guitarDoubleSource.disconnect(); } catch {} }
      for (let di = 0; di < guitarDoubleNodes.length; di += 1) {
        try { guitarDoubleNodes[di].disconnect(); } catch {}
      }
      // La voz se contabilizó al entrar (activeInstrumentVoiceCount++); este
      // return temprano debe liberarla igual que el resto de paths, o cada
      // timing no-finito agota el pool de voces de forma permanente.
      activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
      return;
    }
    // UN SOLISTA NO SE PISA A SÍ MISMO (2026-08-29, queja recurrente: "hay instrumentos que
    // siguen sonando estirados"). Descartadas ya las dos causas de material —los bancos
    // tienen huecos de 1-3 semitonos y las ventanas de registro se corrigieron—, quedaba
    // ésta: no hay NINGUNA gestión monofónica. Cada nota se dispara como voz independiente
    // y vive hasta su release, así que una flauta puede tener dos o tres notas sonando a la
    // vez. Medido con estiradoStats(): el lead de celta se solapa consigo mismo el 56 % de
    // las notas (1,27 pasos de cola), la flauta de indian el 26 %, el ney de arabic el 22 %.
    // Físicamente imposible en un viento o en un arco solista, y suena exactamente a goma.
    //
    // Sólo se aplica a los instrumentos MONOFÓNICOS por física. Las cuerdas pulsadas
    // (sitar, oud, arpa, guitarra) quedan fuera a propósito: ahí la cuerda anterior SIGUE
    // vibrando de verdad, y cortarla mataría el instrumento.
    // Y nunca corta notas SIMULTÁNEAS (un acorde escrito en una pista de viento): el mismo
    // guard de 30 ms que usa el ligado de frase para no emborronar medio acorde.
    // Knob: window.SOLISTA_MONOFONICO = false.
    // EL BAJISTA APAGA LA CUERDA AL PULSAR LA SIGUIENTE (2026-09-11, primer informe del cazador de estiradas en una
    // polca celta: "bass 22/46 cola larga 0.25→0.85s"). La campana de BASS_RING_SEC (0,85 s, validada a oído el
    // 07-12 para que el bajo no sonara a golpe) seguía viva debajo de la nota siguiente: en un oom-pah cada golpe se
    // montaba sobre el otro. La campana se queda donde hay hueco; al entrar la siguiente nota del mismo bajo, la
    // anterior se apaga en 60 ms, como la mano del bajista.
    const bancoDeBajoMonofonico = /bass/.test(String(activeRealBank || '').toLowerCase());
    const bancoMonofonico = bancoDeBajoMonofonico || /(ney|nay|kawala|kaval|flute|recorder|clarinet|oboe|bassoon|piccolo|whistle|shakuhachi|panflute|pan-flute|mizmar|zurna|duduk|sax|trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|bagpipe|gaita)/
      .test(String(activeRealBank || '').toLowerCase()) || esArcoDeLinea;
    const pistaDelSolista = String((options && options.trackId) || '').toLowerCase();
    // …SALVO LA ELÉCTRICA SOLISTA (2026-10-06): en un solo con ganancia se toca en una cuerda y el dedo
    // que pisa la siguiente apaga la anterior (guitarra-solista-ligada.js).
    const esGuitarraSolistaLigada = !!window.GuitarraSolistaLigada && window.GuitarraSolistaLigada.esSolistaLigada(pistaDelSolista, activeRealBank);
    ligadoMonofonico({ bancoMonofonico, esArcoFrotado: esArcoDeLinea, staccatoEscrito: articulation === 'staccato', esGuitarraSolistaLigada, pistaDelSolista, activeRealBank, time, ligadoDeArco, bancoDeBajoMonofonico, gain, source, endAt, midi, notasEnArcada, largoDeArcada, guitarDoubleGain, guitarDoubleSource });
    // Registro del LIGADO: sin cortes ni monofonía, solo memoria de la última nota. Los
    // bancos que ya pasan por `__vozSolista` no lo necesitan (aquel llega antes al leerlo),
    // pero la cuerda frotada de sección sí: es su única forma de saber que viene ligada.
    if (esBancoSostenido && esPistaDeUnaVoz) {
      // EL CONTADOR VA FUERA DEL KNOB, A PROPÓSITO. Si se apaga con él, el control negativo
      // (LEGATO_SAMPLER=false) devuelve "0 de 0 notas" — que no prueba nada: no distingue
      // "el ligado está apagado" de "aquí no sonó ningún banco sostenido". Contando SIEMPRE
      // las notas y solo las ligadas cuando el knob está encendido, el control dice lo que
      // tiene que decir: mismas notas, cero ligadas.
      const cuentaLigado = (window.__ligadoStats = window.__ligadoStats || Object.create(null));
      const filaLigado = (cuentaLigado[bancoParaLigado] = cuentaLigado[bancoParaLigado] || { notas: 0, ligadas: 0 });
      filaLigado.notas += 1;
      if (ligaConLaAnterior) filaLigado.ligadas += 1;
      if (window.LEGATO_SAMPLER !== false) {
        const memoriaLigado = (window.__ultimaNotaLigada = window.__ultimaNotaLigada || Object.create(null));
        memoriaLigado[claveDeLigado] = { inicio: time, fin: endAt, midi, ctx: audioCtx };
      }
    }
    // MOTIVOS DE "NOTA ESTIRADA" (2026-09-11, usuario: "¿las notas estiradas las podemos cazar en el panel?"). Al
    // oído "estirada" son varias cosas distintas; aquí se apuntan todas las que ya están decididas en este punto.
    if (entradaDelAnillo) {
      try {
        const motivosDeEstirado = [];
        const segundosQueSonara = Math.max(0, endAt - time);
        const materialRestante = Math.max(0, (Number(sampleBuffer && sampleBuffer.duration) || 0) - (Number(offsetReproduccion) || 0))
          / Math.max(0.05, velocidadDeLecturaDeLaNota);
        if (Math.abs(semitones) >= 3) motivosDeEstirado.push({ codigo: 'transpuesta', detalle: (semitones > 0 ? '+' : '') + semitones + 'st' });
        if (source.loop) motivosDeEstirado.push({ codigo: 'bucle', detalle: segundosQueSonara.toFixed(2) + 's' });
        else if (segundosQueSonara > materialRestante + 0.05) motivosDeEstirado.push({ codigo: 'sin material', detalle: segundosQueSonara.toFixed(2) + '>' + materialRestante.toFixed(2) + 's' });
        // EL CUT ESCALONADO NO ES SOSPECHOSO: ES LA CURA (2026-09-14). Se apuntaba como motivo
        // 'cut' toda nota con el escalón puesto, así que el panel las contaba como estiradas y
        // el usuario leía "lead 8/104 (cut 8)" en un violín que no estira — eran las 8 notas que
        // llevan el arreglo del 09-11 (la altura SALTA en 35 ms, no hay rampa que estirar).
        // Un chivato que señala su propio arreglo manda a buscar donde no hay nada. Solo se
        // apunta cuando el escalón está DESACTIVADO (CUT_DE_ARCO_ESCALON=false), que es cuando
        // vuelve a ser una rampa de afinación y sí puede oírse como un estirado sintético.
        if (portamentoEscrito && cutDeArcoEscalonado) {
          // nada que apuntar
        } else if (portamentoEscrito || meendIndio) {
          motivosDeEstirado.push({ codigo: 'deslizada', detalle: '' });
        }
        if (adornoArco) motivosDeEstirado.push({ codigo: String(adornoArco.tipo || 'adorno'), detalle: '' });
        // La campana del bajo (BASS_RING_SEC) no es sospechosa si el corte del bajo la apaga al entrar la siguiente.
        const colaCortadaPorLaSiguiente = /bass/.test(String(activeRealBank || '')) && true;
        if (!colaCortadaPorLaSiguiente && segundosQueSonara > (Number(duration) || 0) * 1.6 + 0.15) motivosDeEstirado.push({ codigo: 'cola larga', detalle: (Number(duration) || 0).toFixed(2) + '→' + segundosQueSonara.toFixed(2) + 's' });
        entradaDelAnillo.motivos = motivosDeEstirado;
        entradaDelAnillo.duracion = Math.round(segundosQueSonara * 100) / 100;
        entradaDelAnillo.ligada = ligadoDeArco === true;
      } catch (e) { window.RedDeFallos?.avisar(e, 'motivos de nota estirada'); }   // el diagnóstico nunca tumba el disparo
    }
    try {
      // FIX BUG 1: Usar offset correcto en lugar de loopStart (loopStart tiene clamping diferente)
      source.start(startAt, offsetReproduccion);
      if (!window.__VOZ_ECONOMICA) lfoOsc.start(time);
      if (vibratoOsc) { vibratoOsc.start(time); vibratoOsc.stop(endAt + 0.02); }
      source.stop(endAt + 0.02);
      if (!window.__VOZ_ECONOMICA) lfoOsc.stop(endAt + 0.02);
      // Doblaje: arranca/para con la voz principal (mismo offset, misma ventana).
      if (guitarDoubleSource) {
        try {
          guitarDoubleSource.start(startAt + (guitarDoubleSource.__retrasoDeLaToma || 0), offset);
          guitarDoubleSource.stop(endAt + 0.02);
        } catch (e) {
          // Si no arranca, limpiar sus nodos para no dejar islas colgando.
          try { guitarDoubleSource.disconnect(); } catch {}
          for (let di = 0; di < guitarDoubleNodes.length; di += 1) {
            try { guitarDoubleNodes[di].disconnect(); } catch {}
          }
          guitarDoubleSource = null;
        }
      }
    } catch (startErr) {
      activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
      try { source.disconnect(); } catch {}
      try { lfoOsc.disconnect(); } catch {}
      try { lfoDepth.disconnect(); } catch {}
      if (vibratoOsc) { try { vibratoOsc.disconnect(); } catch {} }
      if (vibratoDepth) { try { vibratoDepth.disconnect(); } catch {} }
      try { filter.disconnect(); } catch {}
      try { pan.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
      for (let gi = 0; gi < guitarAmpNodes.length; gi += 1) {
        try { guitarAmpNodes[gi].disconnect(); } catch {}
      }
      for (let fi = 0; fi < sampleFxNodes.length; fi += 1) {
        try { sampleFxNodes[fi].disconnect(); } catch {}
      }
      if (guitarDoubleSource) { try { guitarDoubleSource.disconnect(); } catch {} }
      for (let di = 0; di < guitarDoubleNodes.length; di += 1) {
        try { guitarDoubleNodes[di].disconnect(); } catch {}
      }
      if (window.__traceVoices) {
        window.__voiceTrace = window.__voiceTrace || [];
        if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'ABORT', reason: 'sample-start-failed', track: requestedTrackId, error: String(startErr && startErr.message || startErr) });
      }
      return;
    }
    // Desconectar nodos después de terminar para liberar memoria. IDEMPOTENTE + SAFETY-TIMER:
    // el decremento vivía SOLO en onended — con el ctx suspendido/throttled (pantalla apagada en
    // móvil) onended puede no llegar NUNCA → contador atascado → 'BLOCKED voice-pool' → mudo
    // progresivo. El timer de seguridad garantiza la liberación (mismo patrón que trigger-bass).
    let sampleVoiceReleased = false;
    let sampleVoiceSafetyId = 0;
    const releaseSampleVoice = () => {
      if (sampleVoiceReleased) return;
      sampleVoiceReleased = true;
      if (sampleVoiceSafetyId) { clearTimeout(sampleVoiceSafetyId); sampleVoiceSafetyId = 0; }
      activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
      try { source.disconnect(); } catch {}
      try { lfoOsc.disconnect(); } catch {}
      try { lfoDepth.disconnect(); } catch {}
      if (vibratoOsc) { try { vibratoOsc.disconnect(); } catch {} }
      if (vibratoDepth) { try { vibratoDepth.disconnect(); } catch {} }
      try { filter.disconnect(); } catch {}
      try { pan.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
      for (let gi = 0; gi < guitarAmpNodes.length; gi += 1) {
        try { guitarAmpNodes[gi].disconnect(); } catch {}
      }
      for (let fi = 0; fi < sampleFxNodes.length; fi += 1) {
        try { sampleFxNodes[fi].disconnect(); } catch {}
      }
      // Doblaje estéreo de guitarra: liberar su source y TODOS sus nodos extra.
      if (guitarDoubleSource) { try { guitarDoubleSource.disconnect(); } catch {} }
      for (let di = 0; di < guitarDoubleNodes.length; di += 1) {
        try { guitarDoubleNodes[di].disconnect(); } catch {}
      }
    };
    source.onended = releaseSampleVoice;
    if (!esRenderOffline(audioCtx)) {
      const sampleVoiceSafetyMs = Math.max(1500, ((endAt - audioCtx.currentTime) * 1000) + 3000);
      sampleVoiceSafetyId = setTimeout(releaseSampleVoice, Math.min(45000, sampleVoiceSafetyMs));
    }
    instrumentPlaybackStats.sampleHits += 1;
    instrumentPlaybackStats.lastBank = activeRealBank;
    instrumentPlaybackStats.lastPreset = "mic-sample";
    instrumentPlaybackStats.lastAt = performance.now();
    if (DEBUG_PERF_LOGGING && requestedTrackId) {
      const nowPerf = performance.now();
      const lastLogAt = triggerInstrumentOneShotAt._lastSampleDiagAt || 0;
      if (nowPerf - lastLogAt > 250) {
        triggerInstrumentOneShotAt._lastSampleDiagAt = nowPerf;
        perfLog(
          "SampleDiag",
          `track=${requestedTrackId} bank=${activeRealBank} peak=${samplePeak.toFixed(3)} vel=${finalVelocity.toFixed(3)} trackVol=${trackVolume.toFixed(3)} instVol=${Number(state.instrumentVol || 0).toFixed(3)}`
        );
      }
    }
    return;
  }

  // RUTA SYNTH completa (extraída del monstruo, lote B3 2026-07-09): resolución
  // del preset efectivo, filtro/ladder, envolventes, osciladores (spread/drift/
  // FM/PWM/sub/unison/noise), drawbars+Leslie de órgano, drive/amp, keyclick,
  // schedule y limpieza onended (decrementa el pool). Es el tramo final de la
  // función madre: el llamador la invoca como última sentencia.
  // EL RODANTE QUE SE OYE (2026-10-22): con el picado (GOA_RODANTE_PICADO) y el bombo con grave (sub ×3), medido por
  // ventanas de 25 ms en 40-120 Hz: bombo a −15 dB y cada nota del rodante a −33 → entre bombo y bombo quedaba un hueco
  // de −45/−60, «bombo-silencio». En la psy grabada el bajo va 5-9 dB por debajo del bombo y NUNCA calla. ×5 sobre el
  // ×3 lo deja a ~8 dB del bombo con el hueco justo antes del golpe (×3,5 se quedaba a 11); el pico del máster no se
  // mueve. Knob: GOA_RODANTE_QUE_SE_OYE = false (vuelve al ×3) o un número (factor sobre el ×3).
  function factorDelRodanteQueSeOye() {
    if (window.GOA_RODANTE_QUE_SE_OYE === false) return 1;
    return Number(window.GOA_RODANTE_QUE_SE_OYE) > 0 ? Number(window.GOA_RODANTE_QUE_SE_OYE) : 7;   // 12-11: de ×5 a ×7 (+3 dB); en full-on el bombo le sacaba 8 dB (mediana de las referencias, 5) y la octava de 125 Hz caía bajo todas
  }
  // EL BAJO DE CLUB QUE SE OYE (2026-10-24, grabado el DIRECTO de house y silenciando pista a pista). El `sub` son dos
  // senos más otro a la octava de abajo: con las notas en Fa1-Fa3 ese tercero cae en 22-44 Hz, y quitando el bajo la
  // octava de 31 Hz bajaba 16 dB —el bajo vivía DEBAJO del bombo (ya en 50-63 Hz, BOMBO_DE_CLUB_NATIVO)— y entre golpe
  // y golpe el grave quedaba 6-8 dB más hueco que en las referencias. Es lo mismo que se le quitó a goa (sin sótano) y lo
  // que el usuario oyó en el synthwave el 08-11: «un seno sin armónicos desaparece en altavoces normales». Aquí: sin la
  // octava de abajo y con la segunda onda en triángulo (3.º y 5.º armónico, el cuerpo de 120-300 Hz que se oye en un
  // altavoz pequeño), solo en el club medido contra referencias. Knob: window.BAJO_DE_CLUB_SIN_SOTANO = false.
  function bajoDeClubSinSotano(cfg, rodanteDeGoa, effectivePreset, requestedTrackId, generoActual) {
  if (rodanteDeGoa || window.BAJO_DE_CLUB_SIN_SOTANO === false || !cfg || effectivePreset !== "sub"
      || String(requestedTrackId || "") !== "bass") return cfg;
  const generoDelBajo = String(generoActual || "").toLowerCase();
  if (!/^(house|deephouse|techhouse|techno|minimal|acid|trance|psytrance|edm|synthwave)$/.test(generoDelBajo)) return cfg;
  return Object.assign({}, cfg, generoDelBajo === "psytrance" ? { wave1: "sawtooth", wave2: "sawtooth", detune: 0, subGain: 0, filter: 380, q: 1.6, filterEnv: { start: 1, amt: 4.5, decay: 0.045 } } : { wave2: "triangle", subGain: 0 });   // Psytrance (12-11): su rodante aislado era casi un seno (250 Hz a −25 dB, 125 Hz de la mezcla bajo toda referencia); sierra con el filtro que se cierra («tuk»), como goa. Envolvente y nivel, los suyos.
  }

  // EL SUELO DE SOSTENIDO BAJA CON LA MEZCLA DE LAS REFERENCIAS (2026-10-24, motor de club). El suelo fijo de 0,14 del
  // sostenido de los sintes se quedó a propósito el 09-14 (el cuerpo sostenido es belleza), pero dejaba sin efecto la
  // mezcla medida contra música real: la voz bajaba 6 dB y su sostenido —casi toda la energía de un pad— no se movía.
  // Si esa mezcla baja esta pista (solo deltas negativos, solo los géneros de su tabla), el suelo baja lo mismo; en el
  // resto del catálogo sigue donde lo dejó el oído. Knob: window.SUELO_SIGUE_A_LA_MEZCLA = false.
  function sueloQueSigueALaMezcla(genero, pista) {
    if (window.SUELO_SIGUE_A_LA_MEZCLA === false || !window.MezclaDeLasReferencias) return 1;
    return Math.pow(10, Math.min(0, window.MezclaDeLasReferencias.deltaDeLaPista(genero, pista)) / 20);
  }

  // UN BAJO NO CANTA EN LA OCTAVA DEL LEAD (2026-08-11). El usuario pegó un quienSono() de
  // breakbeat con el `reese` disparando en casi cada paso entre MIDI 57 y 72 — la octava del
  // solista, con timbre de bajo saturado. Trazado: 513 notas, MIDI 0..88, y 507 de ellas
  // FUERA del registro de un bajo. Eso es lo que se oye como "mucho ruido que lo tapa todo",
  // y es la causa real del viejo "parece reese haciendo solos" (que se había perseguido
  // siempre bajándole el amp: dos veces, sin resolverlo, porque el problema era el REGISTRO).
  //
  // El plegado va AQUÍ y no en el generador de clips porque el reese de los electrónicos NO
  // suena por clips del arreglo: comprobado en vivo, cero clips de esa pista y las notas
  // vienen de un PATRÓN de pasos. Perseguir ruta por ruta es el juego que esta base ya ha
  // perdido varias veces; por la voz pasan TODAS, venga la nota de donde venga.
  //
  // Se PLIEGA por octavas, no se clampea: clampear amontona notas en el mismo pitch y
  // convierte la línea en un pedal. Y de paso rescata las notas rotas — un MIDI 0 (8 Hz de
  // infrasonido retumbando sin nota) sube a 36. Solo afecta a presets de bajo.
  // Knob: BASS_REGISTER_CEILING el techo (BASS_VOICE_FOLD, knob retirado el 2026-10-13 (sin tocar en 30+ días; la historia de git guarda la otra rama)).
  function plegarAlRegistroDeBajo(alturaEscrita) {
    const techoBajo = Number.isFinite(Number(window.BASS_REGISTER_CEILING))
      ? Number(window.BASS_REGISTER_CEILING) : 55;
    let alturaBajo = Number(alturaEscrita);
    while (alturaBajo > techoBajo) alturaBajo -= 12;
    while (alturaBajo < 28) alturaBajo += 12;
    return alturaBajo;
  }
  // CONTADOR DEL ABANICO (2026-11-03, «el lead de trance me sigue pareciendo de tirapichón»).
  // Las 4 sierras laterales del supersaw (la «sábana») las quita el gobernador de carga en
  // cuanto suenan ≥12 voces —≥6 con la protección de estrés— y en móvil nunca suenan. Los
  // renders offline las llevan SIEMPRE, así que ninguna medida offline ve lo que se oye en
  // directo. Esto cuenta, solo en directo, cuántas notas con abanico declarado lo pierden y
  // por qué. Leer: ContadorDeAbanico.informe() en la consola mientras suena; reiniciar() lo vacía.
  window.ContadorDeAbanico = window.ContadorDeAbanico || (function () {
    let filas = {};
    function anotar({ genero, pista, preset, motivo, vocesActivas, topeDeVoces }) {
      const clave = `${genero} · ${pista} · ${preset}`;
      const fila = filas[clave] || (filas[clave] = { notas: 0, completas: 0, carga: 0, cargaConProteccion: 0, movil: 0, apagado: 0, sumaVoces: 0, maxVoces: 0, topeDeVoces: 0 });
      fila.notas += 1;
      fila[motivo] += 1;
      fila.sumaVoces += vocesActivas;
      fila.maxVoces = Math.max(fila.maxVoces, vocesActivas);
      fila.topeDeVoces = topeDeVoces;
    }
    function informe() {
      const tabla = Object.entries(filas).sort((a, b) => b[1].notas - a[1].notas).map(([clave, fila]) => ({
        clave, notas: fila.notas,
        "% completas": Math.round(100 * fila.completas / fila.notas),
        "% sin abanico por carga": Math.round(100 * (fila.carga + fila.cargaConProteccion) / fila.notas),
        "  …con protección de estrés": fila.cargaConProteccion,
        "% móvil": Math.round(100 * fila.movil / fila.notas),
        "voces activas (media/máx/tope)": `${(fila.sumaVoces / fila.notas).toFixed(1)} / ${fila.maxVoces} / ${fila.topeDeVoces}`,
      }));
      if (typeof console.table === "function") console.table(tabla);
      return tabla;
    }
    return { anotar, informe, reiniciar() { filas = {}; } };
  })();

  function reproducirVozSynth(contexto) {
    const { midi: midiPedido, time, duration, velocity, options, targetMidi, noteNorm, maqamCents,
    generoActual, requestedTrackId, requestedInstrumentId, articulation, articulationCfg, activeRealBank,
    selectedPreset, trackPan, trackVolume, trackFilter, factoresDeEntrada } = contexto;
  const esVozDeBajo = /(reese|infernalbass|wobble)/.test(String(selectedPreset || ""))
    || /^sub$/.test(String(selectedPreset || ""));
  let midi = midiPedido;
  if (esVozDeBajo && Number.isFinite(Number(midiPedido))) midi = plegarAlRegistroDeBajo(midiPedido);
  // EL BAJO NO TOCA LA GRABACIÓN DEL MICRO (2026-08-25, quienSono() en indian:
  // `bass (synth) mic-sample` nota 45). "mic-sample" es el preset del SLOT MELÓDICO
  // global — set-enabled lo fuerza cuando hay un buffer de micro cargado — y cuando una
  // nota de bajo cae a la ruta synth lo heredaba tal cual: el grave pasaba a reproducir
  // la grabación del usuario transportada. Para el bajo el fallback correcto es el del
  // banco (upright-bass → "sub"), tenga o no buffer el micro.
  // …NI NINGUNA OTRA PISTA (2026-11-03, trance medido en directo: el stab pedía `rhodes`, el banco no estaba y sonaron
  // dos senos canciones enteras). En la ruta de sinte `mic-sample` no reproduce ninguna muestra: es su config de dos senos.
  // Si una nota llega aquí con él, su banco no estaba listo: suena el sinte de reserva de ESE banco, como manda el patrón
  // «banco no disponible → synth esta nota + precarga».
  const effectivePreset = selectedPreset === "mic-sample"
    ? getSamplerBankFallbackPreset(activeRealBank || requestedInstrumentId, state.autoComposerGenre)
    : selectedPreset;
  // Chivato de diagnóstico: esta voz cayó a SYNTH (no sample)
  if (window.__traceVoices) {
    window.__voiceTrace = window.__voiceTrace || [];
    // `instr` es el INSTRUMENTO SOLICITADO, que no es lo mismo que el banco: la selección
    // de banco parte de él (resolveRealInstrumentPresetKeyStrict / normalizeRealSamplerBankKey),
    // así que cuando una voz cae al sinte teniendo su banco cacheado, la explicación suele
    // estar aquí y no en la carga. Sin este campo, "pedía bass-electric y sonó sub" no se
    // podía adjudicar.
    if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'SYNTH', track: requestedTrackId, instr: requestedInstrumentId, preset: effectivePreset, bancoPedido: activeRealBank });
  }
  // Anillo unificado (auditoría del bajo 2026-07-11): las voces SYNTH también se
  // registran — sin esto, un bajo sub/reese era INVISIBLE para quienSono/auditBass
  // y "no suena el sinte de bajo" no se podía distinguir de "suena por sample".
  if (window.SAMPLE_TRIGGER_TRACE !== false && typeof audioCtx !== "undefined" && audioCtx) {
    const anilloSynth = window.__sampleTriggerLog || (window.__sampleTriggerLog = []);
    anilloSynth.push({
      t: audioCtx.currentTime,
      bank: "(synth) " + String(effectivePreset || ""),
      notaPedida: Math.round(Number(targetMidi) || Number(midi) || 0),
      zona: "", semitonos: 0, wav: "",
      track: String(requestedTrackId || ""),
      ruta: "synth",
    });
    if (anilloSynth.length > 400) anilloSynth.splice(0, anilloSynth.length - 200);
  }
  let cfg = getInstrumentConfig(effectivePreset) || getInstrumentConfig("guitar") || getInstrumentConfig("lead");
  // CARÁCTER DE SÍNTESIS POR GÉNERO (07-30): el preset da el punto de partida y el género lo
  // EMPUJA (filtro, resonancia, unísono, saturación, ataque/cola, envolvente). Sin esto el
  // género solo podía ELEGIR entre ~8 sintes para 21 estilos, y separar dos géneros
  // reasignando ids es suma cero: cada colisión que se cierra abre otra. Devuelve el cfg
  // intacto si el género no es electrónico o la capa está apagada.
  // Ver src/audio/genre-synth-character.js. Knob: window.GENRE_SYNTH_CHARACTER = false.
  if (cfg && typeof window.applyGenreSynthCharacter === 'function') {
    try {
      cfg = window.applyGenreSynthCharacter(cfg, {
        genre: String((typeof state !== 'undefined' && state && state.autoComposerGenre) || '').toLowerCase(),
        preset: effectivePreset,
        songSeed: Number(typeof state !== 'undefined' && state && state.autoComposerSongCounter) || 0, track: requestedTrackId,   // track: la envolvente de la firma no toca el bajo
      }) || cfg;
    } catch (e) { window.RedDeFallos?.avisar(e, "un adorno de timbre jamás debe impedir que suene la nota"); }
  }
  // DIRECCIÓN SERIA (2026-09-08): después del carácter por género, una sola puerta global
  // pone techo a brillo, resonancia, unísono y registro de las voces de síntesis melódicas
  // (lo que el usuario llama "feria"). Ver src/audio/direccion-seria.js. Knob: DIRECCION_SERIA=false.
  if (cfg && window.DireccionSeria) {
    try {
      cfg = window.DireccionSeria.aplicar(cfg, { preset: effectivePreset, track: requestedTrackId }) || cfg;
    } catch (e) { if (window.RedDeFallos) window.RedDeFallos.avisar(e, 'DireccionSeria.aplicar'); }
  }
  // EL RODANTE DE GOA DEJA SITIO AL BOMBO (2026-10-19, el usuario grabó una pista de psy: «tiene mucha más
  // potencia que el nuestro en los bass»). Medido dentro de cada pulso: en la referencia bombo y bajo SE
  // TURNAN (35-70 Hz cae ~20 dB fuera del bombo) y el bajo lleva ~5 dB más de 150-400 Hz; en la nuestra esa
  // banda estaba plana todo el pulso. El bajo de goa sale por aquí (preset `sub`, pista `bass`, dos senos) y
  // las tres semicorcheas de cada pulso duraban el suelo de 0,35 s con sostenido ≥0,14: tres colas montadas =
  // un zumbido sin cuerpo encima del bombo. El rodante psy es sierra con el filtro que se cierra en ~40 ms
  // («tuk») y su sub una octava abajo, y cada nota muere antes de la siguiente (más abajo: duración y suelo).
  // El `BAJO_PSY_GOA` de trigger-bass buscaba lo mismo por una ruta por la que goa ya no pasa.
  // Knob: window.GOA_RODANTE_CON_HUECO = false.
  const rodanteDeGoa = window.GOA_RODANTE_CON_HUECO !== false && cfg && effectivePreset === "sub"
    && String(requestedTrackId || "") === "bass" && String(generoActual || "").toLowerCase() === "goa";
  if (rodanteDeGoa) {
    cfg = Object.assign({}, cfg, {
      wave1: "sawtooth", wave2: "sine", detune: 0,
      // EL RODANTE PICADO (2026-10-21, «goa sigue sonando cutre»): con sostenido 0,45 cada semicorchea seguía sonando
      // al entrar la siguiente (aislado: un DRON a 55 Hz). Ahora cae en ~70 ms: bombo-bajo-bajo-bajo. Knob: GOA_RODANTE_PICADO.
      attack: 0.002, decay: window.GOA_RODANTE_PICADO === false ? 0.07 : 0.1,
      sustain: window.GOA_RODANTE_PICADO === false ? 0.45 : 0.06, release: 0.03,
      filter: 380, q: 1.6, subGain: 0.55,
      filterEnv: { start: 1, amt: 4.5, decay: 0.045 },
    });
    // Con el rodante ya en 41-78 Hz (bass-line-generator, TECHO_DEL_RODANTE_PSY) el sub a la octava de abajo
    // caería en 20-39 Hz: no se oye y gasta margen del máster. El peso lo lleva la fundamental (el seno de
    // wave2 va al unísono). Knob: window.GOA_BAJO_SIN_SOTANO = false.
    if (window.GOA_BAJO_SIN_SOTANO !== false) cfg.subGain = 0;
  }
  cfg = bajoDeClubSinSotano(cfg, rodanteDeGoa, effectivePreset, requestedTrackId, generoActual);
  if (!cfg) {
    if (window.__traceVoices) {
      window.__voiceTrace = window.__voiceTrace || [];
      if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'ABORT', reason: 'missing-config', track: requestedTrackId, preset: effectivePreset });
    }
    activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
    return;
  }
  // Guard defensivo: si cfg no tiene filter (o cualquier valor numérico
  // requerido) la cadena de AudioParams explota con non-finite. Se aborta
  // limpiamente en vez de lanzar setValueAtTime(NaN).
  const cfgFilter = Number(cfg.filter);
  const cfgAttack = Number(cfg.attack);
  if (!Number.isFinite(cfgFilter) || cfgFilter <= 0 || !Number.isFinite(cfgAttack)) {
    if (window.__traceVoices) {
      window.__voiceTrace = window.__voiceTrace || [];
      if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'ABORT', reason: 'bad-config', track: requestedTrackId, preset: effectivePreset, filter: cfgFilter, attack: cfgAttack });
    }
    activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
    return;
  }
  // PLIEGUE DE REGISTRO PARA EL ÓRGANO ADITIVO (2026-07-10, eval:balance raggamuffin
  // "bubble organ a 27 Hz / MIDI 20"): a diferencia de los bancos sampleados, el
  // órgano synth NO tiene REAL_BANK_PLAYBACK_PROFILE que pliegue octavas → una nota
  // de raíz subgrave se toca literal (fundamental ~26 Hz, inaudible). Un bubble/keys
  // de reggae/ska nunca vive ahí (reggae mide 1859 Hz = MIDI ~79). Solo folamos el
  // subgrave ROTO (< C2/36) hacia el registro medio; el órgano grave legítimo
  // (pedales ≥ C2) no se toca.
  // UNA SOLA CADENA DE PLIEGUES (2026-11-01). El plegado del bajo de arriba escribía `midi` y la frecuencia salía de
  // `targetMidi`, así que reese, wobble y sub llevaban meses sonando sin plegar, en la octava del lead. Y el slide
  // arrancaba de su altura escrita: una voz plegada entraba resbalando desde otra octava. Todo lo que hace sonar una
  // altura pasa por aquí, y el slide sale de donde de verdad sonó la nota anterior.
  const alturaQueSuena = (alturaEscrita) => {
    let organFoldedMidi = esVozDeBajo ? plegarAlRegistroDeBajo(alturaEscrita) : alturaEscrita;
    if (String(effectivePreset).toLowerCase() === "organ") {
      while (organFoldedMidi < 36) organFoldedMidi += 12;
    }
  // EL SUELO DEL RODANTE PSY SE ASEGURA AL SONAR (2026-10-20): el compositor ya lo escribe en Mi1-Re#2, pero el
  // transporte de tono de la canción se aplica DESPUÉS (medido: el generador devolvía 28-40 en Mi y sonaba 26-38
  // en Re) y una tónica en Re acababa en Re1, 36,7 Hz, el sótano que sobraba frente a la psy. Aquí ya no hay
  // ruta que lo esquive. Knob: window.GOA_BAJO_SIN_SOTANO = false.
    if (rodanteDeGoa && window.GOA_BAJO_SIN_SOTANO !== false) {
      while (organFoldedMidi < 28) organFoldedMidi += 12;
    }
    // DIRECCIÓN SERIA: el registro agudo se pliega una octava (techo C6, campanas F6). Ver arriba.
    if (window.DireccionSeria) {
      try {
        organFoldedMidi = window.DireccionSeria.plegarRegistro(organFoldedMidi, { preset: effectivePreset, track: requestedTrackId });
      } catch (e) { if (window.RedDeFallos) window.RedDeFallos.avisar(e, 'DireccionSeria.plegarRegistro'); }
    }
    return organFoldedMidi;
  };
  const alturaDeLaVoz = alturaQueSuena(targetMidi);
  const frequency = midiToFrequency(alturaDeLaVoz);
  if (!Number.isFinite(frequency) || frequency <= 0 || !Number.isFinite(time)) {
    if (window.__traceVoices) {
      window.__voiceTrace = window.__voiceTrace || [];
      if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'ABORT', reason: 'bad-frequency', track: requestedTrackId, midi: targetMidi, time });
    }
    activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
    return;
  }
  // GOVERNOR DE CARGA ("muchos microparones"): con el pool de voces cargado, cada nota
  // renuncia a sus capas de LUJO (abanico supersaw + LFO de drift) ANTES de que el hilo
  // de audio se ahogue — se degrada el ancho, no el ritmo. Con pocas voces, lujo íntegro.
  // Dos escalones (07-15 "siempre peta al cambiar a órbita": con el umbral al 55% el
  // governor no llegaba a saltar y el churn sostenido tumbaba el stream de audio):
  // - vozConCarga (≥40% o 6 voces): fuera el abanico supersaw (el lujo más caro)
  // - vozBajoCarga (≥55% u 8 voces): fuera también el LFO de drift por nota
  // En un render offline no hay hilo de audio que ahogar: el lujo va íntegro (ver esRenderOffline).
  const gobernarCarga = !esRenderOffline(audioCtx);
  const vocesQueSuenan = activeInstrumentVoiceCount - (window.VocesEnCola ? window.VocesEnCola.pendientes(audioCtx) : 0);   // lo en cola aún no gasta
  const vozConCarga = gobernarCarga   // con la voz económica (alivio de carga), siempre: fuera el abanico (11-03)
    && (window.__VOZ_ECONOMICA === true || vocesQueSuenan >= Math.max(6, Math.floor(runtimeMaxInstrumentVoices * 0.4)));
  const vozBajoCarga = gobernarCarga
    && vocesQueSuenan >= Math.max(8, Math.floor(runtimeMaxInstrumentVoices * 0.55));
  // Señal de móvil REAL (no IS_MOBILE_DEVICE: el disfraz del deploy lo pone a
  // false en teléfonos y esta protección de carga quedaba muerta → ax alto).
  const movilSinPwm = (typeof isRealMobileAudioDevice === "function")
    ? isRealMobileAudioDevice()
    : (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE);
  const isOrganVoice = String(effectivePreset).toLowerCase() === "organ";
  // VOZ EN WORKLET (11-03): si la nota cabe en el procesador (misma matemática, un nodo en vez de ~20),
  // la fachada sustituye al filtro, la cascada y la ganancia de envolvente; las rampas se programan igual.
  const vozWorklet = window.VozEnWorklet
    ? window.VozEnWorklet.preparar({ audioCtx, cfg, effectivePreset, requestedTrackId, isOrganVoice, movilSinPwm, vozBajoCarga }) : null;
  const filter = vozWorklet ? vozWorklet.filtro : audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  // FRENTE 0 DEL PLAN DE SÍNTESIS (2026-09-09, docs/PLAN-SINTESIS-2026-09-09.md): el preset
  // puede pedir OTRO tipo de filtro (`filterType`): paso alto para que un stab no pise al bajo,
  // paso banda para el "wah" fijo, notch para el hueco. Antes solo había paso bajo. Todo el
  // frente 0 se apaga a la vez poniendo SINTE_FRENTE0 a false en consola (A/B de un solo knob).
  const frente0 = true;
  if (frente0 && /^(lowpass|highpass|bandpass|notch|peaking|lowshelf|highshelf)$/.test(String(cfg.filterType || ""))) {
    filter.type = cfg.filterType;
  }
  // BRILLO GLOBAL de synths (claridad): multiplicador sobre el cutoff de TODAS
  // las voces synth. Razón: "no suena claro en general" y el EQ de máster no puede
  // realzar armónicos que el lowpass por preset (700-3900 Hz) ya quitó — el brillo
  // hay que generarlo en la FUENTE. Default 1.5 CALIBRADO A OÍDO (A/B en vivo,
  // "bien brillante"); override: window.SYNTH_BRIGHTNESS_MUL.
  let synthBrightnessMul = Number.isFinite(Number(window.SYNTH_BRIGHTNESS_MUL))
    ? Math.max(0.5, Math.min(2.5, Number(window.SYNTH_BRIGHTNESS_MUL)))
    : 1.5;
  // CONSCIENTE del género: los géneros con DRIVE/saturación propia (techno/acid/
  // gabber/industrial...) ya generan agudos por su waveshaper por voz; abrirles el
  // filtro ×1.5 alimenta MÁS señal al drive → aspereza ("al cambiar a techno se ha
  // saturado"). En esas familias el brillo se modera. Override: BRIGHTNESS_DRIVE_MUL.
  const generoBrillo = String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase();
  const GENEROS_CON_DRIVE = /^(techno|hardtechno|gabber|hardcore|industrial|acid|goa|psytrance|dubstep|drumandbass|dnb|dark|minimal)$/;
  if (GENEROS_CON_DRIVE.test(generoBrillo) && synthBrightnessMul > 1) {
    const brilloDrive = Number.isFinite(Number(window.BRIGHTNESS_DRIVE_MUL)) ? Number(window.BRIGHTNESS_DRIVE_MUL) : 1.18;
    synthBrightnessMul = Math.min(synthBrightnessMul, brilloDrive);
  }
  const rawCutoff = cfgFilter * articulationCfg.cutoffMul * (1 - (Number(noteNorm) || 0) * 0.16) * synthBrightnessMul;
  let synthCutoff = clamp(rawCutoff, 220, 11000);
  if (!Number.isFinite(synthCutoff)) synthCutoff = 2000;  // fallback seguro
  // EVOLUCIÓN TÍMBRICA LENTA (electrónica): dentro de una sección estable el timbre quedaba
  // ESTÁTICO (el filtro solo barría en los builds) → 16 compases del mismo loop aburren. Aquí
  // el cutoff BASE de cada nota se modula con una onda LENTA leída del TIEMPO ABSOLUTO de audio
  // (no un LFO por nota que arrancaría en fase 0) → todas las notas siguen la MISMA onda global
  // = el filtro "respira" de forma coherente a lo largo del loop, como un DJ moviendo el cutoff.
  // Solo electrónicos (los acústicos NO quieren wah — ver FIX BUG 5 del LFO). El envelope por
  // nota (filterEnv) sigue barriendo rápido ENCIMA; esto mueve su punto de partida despacio.
  // Fase por preset → lead/bass/stab no barren idénticos. Knobs: EDM_FILTER_MOVEMENT (bool),
  // EDM_FILTER_MOVE_DEPTH (def 0.28), ciclo de 8 compases,
  // EDM_FILTER_MOVE_RATE Hz (def 0.045 ≈ 22 s/ciclo, solo para el modo de reloj de pared).
  //
  // ⚠ EL CICLO SE MIDE EN COMPASES, NO EN SEGUNDOS (07-30). Antes la onda se leía del reloj de
  // pared (`0.045 Hz · time`), o sea 22 segundos fijos pasara lo que pasara con el tempo. Como
  // el gesto es MUSICAL, medirlo en segundos hace que su longitud en compases cambie con cada
  // género: a 174 BPM (drum and bass) el ciclo abarcaba ~16 compases y a 93 (synthwave) ~8,6.
  // El mismo "DJ moviendo el cutoff" duraba el doble de frases en un género que en otro, y la
  // fase caía en un sitio arbitrario del compás — podía estar en su punto MÁS CERRADO justo
  // cuando el barrido de sección abre para el drop, restándole fuerza al momento que más
  // importa. Anclado a la frase, la onda vale 1 (neutro) en cada frontera de 8 compases, así
  // que los dos gestos dejan de pelearse. Es el error de unidades de siempre en este motor:
  // mezclar reloj de pared con rejilla musical.
  if (window.EDM_FILTER_MOVEMENT !== false && !(window.SectionFilterSweep && window.SectionFilterSweep.esElDuenoDelFiltro(generoBrillo))
      && /^(techno|hardtechno|house|deephouse|techhouse|trance|psytrance|goa|acid|minimal|dnb|drumandbass|dubstep|breakbeat|edm|gabber|hardcore|industrial|dark|synthwave|electro|jungle|raggamuffin)/.test(generoBrillo)
      && Number.isFinite(time)) {
    // 0,28 → 0,10 (2026-09-08, "sin tanta ola"): el movimiento lento permanente se queda como
    // respiración sutil; el barrido grande es cosa de la sección. OLA_DE_FILTRO_MUL también aquí.
    const profundidadMov = (Number.isFinite(Number(window.EDM_FILTER_MOVE_DEPTH)) ? Number(window.EDM_FILTER_MOVE_DEPTH) : 0.10)
      * (Number.isFinite(Number(window.OLA_DE_FILTRO_MUL)) ? Math.max(0, Number(window.OLA_DE_FILTRO_MUL)) : 1);
    // Fase estable por preset (hash simple del nombre) → cada voz respira desfasada.
    let hashPreset = 0;
    const nombrePreset = String(effectivePreset || '');
    for (let i = 0; i < nombrePreset.length; i += 1) hashPreset = (hashPreset * 31 + nombrePreset.charCodeAt(i)) % 1000;
    const fasePreset = (hashPreset / 1000) * Math.PI * 2;

    // Reloj MUSICAL: playbackStepCounter / 16 = compases transcurridos (el mismo cálculo que
    // usan apply-section-automix, instrument-sync y compañía). Si no avanza —render offline,
    // sonda headless, transporte parado— se cae al reloj de pared de siempre: un gesto de
    // adorno nunca debe congelarse ni desaparecer porque falte un contador.
    const compasesPorCiclo = 8;
    const pasosTranscurridos = Number(typeof state !== 'undefined' && state && state.playbackStepCounter);
    let anguloMov;
    if (Number.isFinite(pasosTranscurridos) && pasosTranscurridos > 0) {
      const compasesTranscurridos = pasosTranscurridos / 16;
      anguloMov = 2 * Math.PI * ((compasesTranscurridos % compasesPorCiclo) / compasesPorCiclo);
    } else {
      const ritmoMovHz = Number.isFinite(Number(window.EDM_FILTER_MOVE_RATE)) ? Number(window.EDM_FILTER_MOVE_RATE) : 0.045;
      anguloMov = 2 * Math.PI * ritmoMovHz * time;
    }
    const movimientoFiltro = 1 + profundidadMov * Math.sin(anguloMov + fasePreset);
    synthCutoff = clamp(synthCutoff * movimientoFiltro, 220, 11000);
  }
  // EL FILTRO LARGO DEL LEAD DE TRANCE (11-03): abre a lo largo del groove y del pico, cierra en el outro (espectaculo-de-trance.js).
  if (String(requestedTrackId || "").toLowerCase() === "lead" && window.ArcoDeEspacio?.trance?.aperturaDelLead) {
    synthCutoff = clamp(synthCutoff * window.ArcoDeEspacio.trance.aperturaDelLead(), 220, 11000);
  }
  // LAS MANOS EN LOS MANDOS DE LA 303, EL REESE Y EL HOOVER (11-03): cada canción gira el corte a su manera a lo largo de las frases
  // (acento-303.js, cada máquina con su rango).
  let mandosDeLa303 = null;
  if (/^(acid|reese|hoover)$/.test(String(effectivePreset || "")) && window.Acento303?.mandos) {
    mandosDeLa303 = window.Acento303.mandos((Number(typeof state !== "undefined" && state && state.playbackStepCounter) || 0) / 16, effectivePreset);
    synthCutoff = clamp(synthCutoff * mandosDeLa303.corte, 220, 11000);
  }
  // El TECHO por-track (trackFilter) se aplica DESPUÉS del movimiento: el barrido controlado
  // del build (BUILD_FILTER_SWEEP) y el cap de móvil-lite deben GANAR — si no, la fase alta de
  // la onda se escapaba ~28% por encima del techo (auditoría). El cap por-track manda siempre.
  if (trackFilter != null && Number.isFinite(trackFilter)) synthCutoff = Math.min(synthCutoff, trackFilter);
  filter.frequency.setValueAtTime(synthCutoff, time);
  // MOVIMIENTO AL TEMPO (2026-09-09, informe "Sala de escucha"): la envolvente de filtro dispara
  // al atacar y se acaba; después la nota se queda quieta hasta que muere, y eso es lo que suena
  // "plano". Aquí el corte sigue respirando al tempo mientras la voz vive, con osciladores
  // COMPARTIDOS (uno por división musical en todo el motor, no uno por voz: eso fue lo que tumbó
  // el apilado en agosto). Solo las voces sintéticas de club, trance, urbano y bass; la tabla de
  // quién se mueve está en movimiento-por-familia.js. Se suelta en liberarVozSynth.
  let soltarLfoDeTempo = null;
  // La nota del wub de dubstep trae su palabra y mueve el filtro ella sola (más abajo): sin el seno compartido encima.
  const palabraDelWub = window.FraseDelWub ? window.FraseDelWub.palabraDe(options) : null;
  if (!palabraDelWub && window.LfoDeTempo && window.MovimientoPorFamilia && !window.__VOZ_ECONOMICA) {
    try {
      const mov = window.MovimientoPorFamilia.para(requestedTrackId, (typeof state !== 'undefined' && state) ? state.autoComposerGenre : '');
      if (mov) {
        soltarLfoDeTempo = (vozWorklet && vozWorklet.conectarLfoDeTempo)
          ? vozWorklet.conectarLfoDeTempo(mov, synthCutoff)   // nodo por pista: el seno entra por su AudioParam, la voz guarda la profundidad
          : window.LfoDeTempo.conectar(filter.frequency, mov.division, synthCutoff * mov.profundidad, filter);
      }
    } catch (e) { window.RedDeFallos?.avisar(e, 'movimiento al tempo'); }
  }
  // Q (resonancia): antes clampada a 0.95 → mataba el "squelch" resonante del acid/
  // EDM. Ahora se permite hasta 14 para que los presets que lo pidan (acid/reese)
  // tengan resonancia de verdad. Los presets acústicos siguen con q baja, sin cambio.
  let voiceQ = Math.max(0.4, Math.min(14, Number(cfg.q) || 0.8));
  if (mandosDeLa303) voiceQ = Math.min(14, voiceQ * mandosDeLa303.resonancia);   // la Q sube cuando el corte cierra
  // RESONANCIA POR SECCIÓN ("acidSweep"): durante el build de acid/goa/psytrance, la Q de
  // las voces resonantes (acid/303, q>=6) SUBE → el grito del 303 que anuncia el drop. El
  // cutoff ya abre vía BUILD_FILTER_SWEEP; esto añade el chillido. Lo fija run-bar en
  // state.acidResonanceMul (1 = neutro). Solo presets resonantes para no afinar de más los
  // pads.
  if ((Number(cfg.q) || 0) >= 6) {
    const sectionResonanceMul = Number(typeof state !== "undefined" && state && state.acidResonanceMul);
    if (Number.isFinite(sectionResonanceMul) && sectionResonanceMul > 1) {
      voiceQ = Math.min(16, voiceQ * sectionResonanceMul);
    }
  }
  // LA RULETA «RESONANCIA» DEL MANDO MÓVIL: dB que se SUMAN a la Q de la voz que nace (la Q de un
  // lowpass de Web Audio va en dB: el factor ×2 de antes llevaba 0,8 a 1,6 dB, inaudible — 13-10).
  // Sin el mando encendido window.MandoDesvio no existe y no hay rama.
  if (window.MandoDesvio && typeof window.MandoDesvio.resonanciaExtraDb === "function") {
    const extraMandoDb = Number(window.MandoDesvio.resonanciaExtraDb());
    if (Number.isFinite(extraMandoDb) && extraMandoDb !== 0) voiceQ = Math.max(0.4, Math.min(16, voiceQ + extraMandoDb));
  }
  filter.Q.value = voiceQ;
  // FILTRO TIPO "LADDER" 24 dB (Moog/303): los presets MUY resonantes (acid/mizmar,
  // q>=6, o cfg.ladder explícito) ganan una 2ª etapa lowpass EN CASCADA (12+12 dB).
  // Un biquad solo (12 dB/oct) deja pasar demasiado armónico por encima del cutoff →
  // el squelch suena "fino/digital"; la cascada da la caída abrupta + cuerpo del
  // ladder analógico. La resonancia vive en la 1ª etapa (la 2ª con Q baja para no
  // apilar picos).
  const usesLadderSlope = cfg.ladder === true || (Number(cfg.q) || 0) >= 6;
  const ladderStage = usesLadderSlope ? (vozWorklet ? vozWorklet.cascada : audioCtx.createBiquadFilter()) : null;
  if (ladderStage) {
    ladderStage.type = "lowpass";
    ladderStage.frequency.setValueAtTime(synthCutoff, time);
    ladderStage.Q.value = 0.55;
  }
  // ENVOLVENTE DE FILTRO (EDM): el cutoff BARRE por nota → el squelch del acid/303,
  // el snap del pluck, el movimiento del lead. Sin esto el synth sonaba estático/
  // genérico. cfg.filterEnv = { start: mult inicial, amt: mult del pico, decay: s }.
  if (cfg.filterEnv && Number.isFinite(synthCutoff)) {
    const fe = cfg.filterEnv;
    let startMul = Number.isFinite(Number(fe.start)) ? Number(fe.start) : 1;
    let amt = Number.isFinite(Number(fe.amt)) ? Number(fe.amt) : 2.5, feDecay = Math.max(0.03, Number(fe.decay) || 0.18);
    if (effectivePreset === "acid" && window.Acento303) ({ inicio: startMul, pico: amt, caida: feDecay } = window.Acento303.barrido({ tiempo: time, options, targetMidi, velocity, inicio: startMul, pico: amt, caida: feDecay, abre: fe.abre }));   // la 303: acento que se carga, slide que no reabre
    const startCut = clamp(synthCutoff * startMul, 120, 16000);
    const peakCut = clamp(synthCutoff * amt, 200, 17000);
    // TIEMPO DE APERTURA POR SONIDO (2026-08-29). Estaba CLAVADO en 12 ms para todos, así
    // que todas las curvas del motor eran del mismo tipo: `snap` —abrir de golpe y caer—,
    // que es perfecto para el squelch del acid y el chasquido del pluck… y hace imposible
    // el otro gesto clásico, el del rave: el filtro que se ABRE DESPACIO durante la nota y
    // llega arriba cuando la nota ya lleva sonando. Con la apertura fija, un supersaw y
    // una 303 hacían el mismo movimiento; ese es buena parte de por qué los leads suenan
    // parecidos entre sí por mucho que cambie el timbre.
    // `fe.abre` (segundos) lo declara cada preset; sin él, los 12 ms de siempre.
    const tiempoDeApertura = Math.max(0.004, Math.min(
      Number.isFinite(Number(fe.abre)) ? Number(fe.abre) : 0.012,
      // Nunca más de dos tercios de la nota: una apertura que no llega a completarse
      // antes de que la nota acabe se oye como un sonido que no termina de abrir.
      Math.max(0.02, (Number(duration) || 0.2) * 0.66),
    ));
    // La etapa ladder SIGUE el mismo barrido (si se quedara estática taparía el squelch).
    const sweepTargets = ladderStage ? [filter.frequency, ladderStage.frequency] : [filter.frequency];
    for (const freqParam of sweepTargets) {
      try {
        freqParam.cancelScheduledValues(time);
        freqParam.setValueAtTime(startCut, time);
        freqParam.linearRampToValueAtTime(peakCut, time + tiempoDeApertura);            // apertura (por sonido)
        freqParam.exponentialRampToValueAtTime(Math.max(160, synthCutoff),
          time + Math.max(feDecay, tiempoDeApertura + 0.02));                            // cae (squelch/snap)
      } catch (e) { window.RedDeFallos?.avisar(e, "tolerar"); }
    }
  }
  
  // EL WUB HABLA (frase-del-wub.js): el corte abre y cierra a tempo mientras dura la nota; sustituye a la envolvente del preset.
  if (palabraDelWub) window.FraseDelWub.automatizar(ladderStage ? [filter.frequency, ladderStage.frequency] : [filter.frequency], palabraDelWub, time, Number(duration) || 0.2, synthCutoff);
  
  // Mínimo aumentado a 0.35s para notas claramente audibles
  // …SALVO EN LA VOZ QUE CANTA (2026-09-11, el usuario: "a veces parece que alguna nota desafina" en
  // synthwave). Sonda de afinación nota a nota contra lo que suena (TrazaNota.tiempo + pyin, lead en
  // solitario): el 9-13 % de las notas del lead de synthwave medía la altura de la ANTERIOR — semicorcheas
  // de 0,16 s estiradas a 0,35 s, más el release, encima de las dos notas siguientes. Dos alturas a la vez
  // en un supersaw se oyen como una nota desafinada. En la melodía, una nota corta dura lo escrito y una
  // cola breve; el suelo sigue para arpegios, pads y el resto, donde nadie ha medido el problema.
  const esVozQueCanta = /^(lead|melody|instrument|guitar_lead)$/.test(String(requestedTrackId || ""));
  const sueloDeDuracion = esVozQueCanta ? Math.min(0.35, duration + 0.06) : 0.35;
  // El rodante de goa (ver EL RODANTE DE GOA DEJA SITIO AL BOMBO): la nota cabe en su semicorchea.
  const semicorcheaDelRodante = (typeof window.stepDuration === "function" && Number(window.stepDuration()) > 0) ? Number(window.stepDuration()) : 0.1;
  const synthDuration = rodanteDeGoa
    ? Math.max(0.06, Math.min(duration * articulationCfg.gateMul, semicorcheaDelRodante * 0.95))
    : Math.max(sueloDeDuracion, duration * articulationCfg.gateMul);
  const synthVelocity = clamp(velocity * articulationCfg.velocityMul, 0.08, 0.95);
  const { silabaDeVoz, synthAttack } = silabaYAtaqueDelSinte(cfg, requestedTrackId, time, Math.max(0.004 + noteNorm * 0.002, cfg.attack * articulationCfg.attackMul));
  // Amplificadores de volumen por preset para compensar diferencias - REDUCIDOS para evitar saturación
  const synthPresetAmpByName = {
    guitar: 0.92,
    "guitar-electric-synth": 0.95,
    "guitar-spanish-synth": 0.94,
    // 0.88 → 0.55 → 0.73 (2026-07-30). La bajada a 0.55 fue por un problema REAL: el órgano
    // sostiene acordes (9 drawbars × N notas), se apilaba y saturaba el bus ("pedorreo"). Pero
    // se le juntó otra decisión de la misma época que tampoco compensó nivel — oscurecerle el
    // filtro de 1800 a 1400 Hz para quitarle lo chillón—, y entre las dos lo dejaron 8 dB por
    // debajo de la batería, medido en rock y metal en tres pasadas seguidas. Ese déficit es de
    // los pocos que sobreviven al criterio de consistencia (≥2 géneros, ≥2 pasadas, ≥8 dB).
    // Se sube a 0.73 (+2,5 dB), deliberadamente CORTO respecto al 0.88 que dio el problema, y
    // muy por debajo de los 8 dB que pide la medida. Verificado en el máster antes y después
    // con eval:render sobre los ocho géneros tocados: 0% de clipping y el pico peor en −5,2 dB,
    // o sea que el apilado no vuelve por aquí. Si de oído reaparece el pedorreo, bajar a 0.62.
    organ: 0.73,
    flute: 0.82,
    violin: 0.80,
    cello: 0.82,
    sub: 0.78,
    // NIVEL (2026-08-09): medido aislado —misma nota, misma velocity, mismo canal— salía a
    // −8,6/−9,6 dB frente a −12,8 de `sub`, o sea +4 dB sobre el resto de la familia y más
    // alto todavía que el reese antes de curarlo. Aquí NO se toca el timbre: su growl (drive
    // 0,26, q 4,2) y su sub limpio a 0,42 vienen de una petición de oído explícita —"rolling
    // bass más presente"— y presente no significa más alto que todos. A diferencia del reese,
    // este sí tiene recorrido por amplitud: su synthPeak es 0,184, lejos del suelo de 0,12,
    // así que bajar el número SÍ baja el sonido. 0.75 → 0.53 ≈ −3 dB.
    infernalbass: 0.53,
    // REESE, QUE NO ESTABA Y CAÍA AL DEFECTO 0.85 (2026-08-09, oído: "el reese suena muy
    // alto" en breakbeat, dnb y dubstep). Es el preset con MÁS material sonando —tres saws
    // desafinadas 30 cents, sub a 0,4 y drive a 0,25— así que necesitaba menos amplitud que
    // nadie y por no estar declarado se llevaba la más alta de los bajos. Medido disparando
    // la misma nota (MIDI 40, velocity 100) por el mismo canal: pico −9,4 dB frente a −12,8
    // de `sub` y −10,4 de `infernalbass`, o sea +3,4 dB sobre el resto de la familia.
    // A 0.62 queda en línea con ellos sin perder el cuerpo que lo hace un reese.
    reese: 0.62,
    lead: 0.85,
    neon: 0.84,
    bright: 0.86,
    keys: 0.84,
    strings: 0.80,
    piano: 0.84,
    // Stabs de electrónica: ACOMPAÑAMIENTO rítmico de fondo, NO protagonista. El
    // industrial-stab/acid/distorted sonaban "muy altos, tapando, como melodía
    // protagonista todo el rato". Bajados para que sean stabs de fondo.
    "industrial-stab": 0.34,
    // acid/distorted: su sonoridad NO se gobierna aquí — el saturador por voz
    // normaliza el nivel (medido: amp 0.42→0.30 dejó acid exactamente igual,
    // −11.7 dB). El nivel real se recorta POST-drive (postDriveLoudnessTrim,
    // más abajo); este amp solo dosifica CUÁNTO se satura (timbre).
    acid: 0.42,
    distorted: 0.55,
    "electro-arp": 0.34,  // arp electro DE FONDO (hipnótico): protagonista le quitaba seriedad al hardtechno
    supersaw: 0.72,       // compensa el abanico de unísono de 7 voces (+~1.5 dB de suma incoherente)
    // Paleta sideral de órbita: shimmer compensa su unísono de 5 voces; pulse su
    // resonancia+sub; glass es FM de senos (flojo por naturaleza) y va más alto.
    // Recalibrados 07-06 ("suena sucio"): instrumentOutSum picaba a +5.1 dB (el
    // apilado de unísono + colas largas + ecos fantasma) y saturaba la red de
    // seguridad del máster. −3 dB de amp ≈ pico bajo el knee.
    "orbita-shimmer": 0.48,
    "orbita-pulse": 0.45,
    "orbita-glass": 0.68,
    "orbita-bleep": 0.34, "orbita-baliza": 0.5, "orbita-modem": 0.3,   // lejos a propósito: una nave a lo lejos, no una alarma de microondas
    "orbita-bloop": 0.36,
    hoover: 0.5,        // 3 voces en unísono + sub + drive: cuerpo rave sin reventar
    // Como solistas de club (11-02, «los instrumentos nuevos se escuchan muy bajos»): sin fila caían al 0,85 del acompañamiento.
    "wt-lead": 1.15,
    "fm-brass-80s": 1.3,
  };
  // El rodante de goa, con su hueco, pierde la energía de las tres colas montadas: medido aislado salía
  // 7 dB por debajo en pico (−11,6 frente a −4,4 dBFS). ×3 lo devuelve a su sitio sin volver a sostener (×2,2 se quedaba 2 dB corto).
  // EL ARP ELECTRO SE OYE EN INDUSTRIAL (11-04, el usuario: «en industrial el electro arp apenas se escucha»). Su 0,34 es el
  // «de fondo» del hardtechno; en industrial y dark es una de las pocas voces de máquina y se perdía bajo la chapa y la
  // guitarra. ×2 (+6 dB) ahí. Knob ELECTRO_ARP_INDUSTRIAL_MUL.
  const realceDelArpEnIndustrial = (effectivePreset === "electro-arp" && /^(industrial|dark)$/.test(String(generoActual || "").toLowerCase()))
    ? (Number.isFinite(Number(window.ELECTRO_ARP_INDUSTRIAL_MUL)) ? Math.max(0, Number(window.ELECTRO_ARP_INDUSTRIAL_MUL)) : 2) : 1;
  // EL METAL FM SE OYE EN HARD TECHNO (11-18, balance por pista, misma canción con uno y otro timbre): como hermano del stab
  // industrial salía 7,0 y 6,7 dB por debajo de él (industrial-hard y schranz) y enterrado, −11,7 bajo su objetivo; en dark y
  // gabber queda en su sitio. La tabla de mezcla de hard techno ya va en su tope de +6, así que se sube aquí. Knob FM_METAL_HARDTECHNO_MUL.
  // El otro hermano, la campana de tabla de ondas (wt-metal), medido igual el mismo día: −12,7 dB de media y −8,3 de pico bajo el
  // stab en industrial-hard, enterrado; en dark, en su sitio. ×4,5, también corto. Knob WT_METAL_HARDTECHNO_MUL.
  const realcePorDefectoEnHardtechno = { "fm-metal": 3.5, "fm-metal-pleno": 1.7, "wt-metal": 4.5 }[effectivePreset];
  const knobDelRealceEnHardtechno = effectivePreset === "wt-metal" ? window.WT_METAL_HARDTECHNO_MUL : window.FM_METAL_HARDTECHNO_MUL;
  const realceDelMetalFmEnHardtechno = (realcePorDefectoEnHardtechno && String(generoActual || "").toLowerCase() === "hardtechno")
    ? (Number.isFinite(Number(knobDelRealceEnHardtechno)) ? Math.max(0, Number(knobDelRealceEnHardtechno)) : realcePorDefectoEnHardtechno) : 1;
  const synthPresetAmpMul = realceDelMetalFmEnHardtechno * realceDelArpEnIndustrial * (Number(synthPresetAmpByName[effectivePreset]) || 0.85) * (rodanteDeGoa ? 3 * factorDelRodanteQueSeOye() : 1) * (String(options.trackId || '').toLowerCase() === 'bass' && window.isIngravidezOrbitaMode?.() ? 1.7 : 1);   // órbita, 11-02 «apenas se oye»: su fader ya está a 1
  // Reducción de volumen durante transiciones de género para evitar artefactos
  const genreTransitionMs = performance.now() - (autoComposerGenreLastChangeAtMs || 0);
  const genreTransitionMul = genreTransitionMs < 200 ? 0.6 : (genreTransitionMs < 500 ? 0.85 : 1.0);
  // FIX: Reducido de 0.44 a 0.26 porque el synth suma 2 osciladores (osc1+osc2),
  // lo que efectivamente DUPLICA el volumen. Con 0.26 * 2 osc ≈ 0.52 efectivo,
  // ahora está más equilibrado con samples que tienen samplePeak ~0.54
  // CONVERGENCIA A LA TABLA OBJETIVO: mismo factor que en la ruta sample (ver allí). × margen del bus de sintes: ver la ruta sample.
  const objetivoGeneroTrim = ((typeof window.getMixConvergeMul === "function")
    ? window.getMixConvergeMul(generoActual, requestedTrackId, { ruta: "synth" }) : 1)
    * (window.MargenDelBusDeSintes ? window.MargenDelBusDeSintes.recorteDeVoz(requestedTrackId) : 1);
  // PARIDAD DE RUTAS (tarea 2026-08-01): la base 0.26 se calibró contra samples "~0.54"
  // ANTES de la normalización de bancos del 07-23 (que subió los gainMul de sample a
  // 1.5–2.1) → la ruta synth quedó ~12-14 dB por debajo y hoy lo compensan parches
  // dispersos en MIX_CONVERGE_DB (edm/deephouse/techhouse/industrial/synthwave). Esta
  // es LA palanca con nombre para consolidarlos: def 0 dB (neutra — el nivel electrónico
  // actual está validado a oído y no se toca a ciegas). Para calibrar: subir esto y
  // retirar los parches de género EN LA MISMA pasada, midiendo. Clamp ±9 dB.
  const paridadRutaSynth = Number.isFinite(Number(window.SYNTH_ROUTE_PARITY_DB))
    ? Math.pow(10, Math.max(-9, Math.min(9, Number(window.SYNTH_ROUTE_PARITY_DB))) / 20) : 1;
  // KNOB DEL DESNIVEL SINTES↔SAMPLES (2026-08-28, oído: "los sintes siguen más altos
  // que los instrumentos y percusión"): un multiplicador GLOBAL sobre la base synth
  // para que el usuario fije el número en vivo (window.SYNTH_TRIM, 0.5-1.2, def 1).
  // La lección del theremin: mi nivel prudente se queda corto — knob y que él decida.
  const trimSynthUsuario = Number.isFinite(Number(window.SYNTH_TRIM))
    ? Math.max(0.5, Math.min(1.2, Number(window.SYNTH_TRIM))) : 1;
  const realceDelBajoAContratiempo = effectivePreset === 'sub' && String(options.trackId || '') === 'bass' && String(state.autoComposerGenre || '').toLowerCase() === 'psytrance' && String(window.getActiveSongRecipe?.()?.name || '') === 'progressive' ? 2 : 1;   // EL BAJO A CONTRATIEMPO DE PSYTRANCE PROGRESSIVE (12-11): 4 notas por compás frente a las 11 del rodante y cada una en el mismo suelo de pico (0,12): el bombo le sacaba 7,9 dB (referencias: mediana 2,8) y la octava de 125 Hz caía 6 dB bajo la más floja. Va DESPUÉS del suelo: antes de él no movía nada.
  const synthPeak = Math.max(0.12 * trimSynthUsuario, 0.26 * trimSynthUsuario * synthVelocity * synthPresetAmpMul * (1 - noteNorm * 0.08) * genreTransitionMul) * sueloDeVolumen(trackVolume) * objetivoGeneroTrim * paridadRutaSynth * realceDelBajoAContratiempo;
  // TRAZEO POR NOTA: descomposición exacta de synthPeak (salvo el suelo 0.12). Igual que
  // en la ruta sample: si el pico gana un multiplicador nuevo, apuntarlo aquí o la sonda miente.
  if (window.TrazaNota && window.TrazaNota.activa === true) {
    window.TrazaNota.registrar({
      ruta: "synth",
      pista: requestedTrackId,
      fuente: String(effectivePreset || "?"),
      midi,
      // `t` es la hora a la que se PROGRAMA (currentTime); `tiempo`, la hora a la que SUENA. En el
      // export offline todo se programa por adelantado y solo `tiempo` casa con el audio.
      tiempo: time,
      pico: synthPeak,
      factores: Object.assign({
        "base.synth": 0.26,
        "velocidad": synthVelocity,
        "↳vel.articulación": articulationCfg.velocityMul,
        "preset.amp": synthPresetAmpMul, "bajo.contratiempo": realceDelBajoAContratiempo,
        "nota.aguda": 1 - noteNorm * 0.08,
        "transición.género": genreTransitionMul,
        "fader": sueloDeVolumen(trackVolume),
        "objetivo.género": objetivoGeneroTrim,
        "paridad.ruta": paridadRutaSynth,
      }, factoresDeEntrada || {}),
    });
  }
  
  // Envelope ADSR completo usando valores del preset - niveles mejorados para claridad
  const envDecay = Math.max(0.04, (cfg.decay || 0.2) * 0.75);
  // SUELO DE SUSTAIN FIJO EN LA RUTA SYNTH (2026-09-10, cazado midiendo con el oído artificial).
  // `Math.max(0.14, …)` es un suelo ABSOLUTO: con los picos reales de mezcla (pad de ambient
  // synthPeak ≈0,04) sustain×pico queda muy por debajo y la nota ataca bajo y luego SUBE a 0,14.
  // Medido con TrazaNota: el 100 % de las notas synth de house (uk-garage) y ambient (luminoso)
  // pegadas al suelo — el pluck moderno (sustain 0,08) sostenido +31 dB por encima de su diseño
  // (de "pluck" a organillo), los pads +15/+18 dB. Y como el suelo no escala, el cuerpo de la voz
  // ignora fader, MIX_CONVERGE_DB y velocity: un pad a −3 dB solo bajaba el ataque.
  // La ruta sample tuvo el mismo fantasma y se curó el 07-31 con un suelo PROPORCIONAL a su pico
  // (samplePeak × 0,08); aquí se deja detrás de un knob porque quitarlo baja de golpe los colchones
  // sintéticos de muchos géneros cuyas mezclas se validaron a oído con el suelo dentro.
  // Knob: window.SUELO_SUSTAIN_PROPORCIONAL = true → suelo proporcional (0,08 del pico, como sample);
  //       = número (p. ej. 0.5) → suelo INTERMEDIO: el cuerpo no baja de esa fracción de SU pico.
  // Medido 09-10 con el export ya arreglado (clímax de house uk-garage): el 0,08 acerca a house (+0,07) y
  // suena más serio, pero más frío, menos humano y menos limpio — de ahí probar fracciones intermedias.
  //       = 'sustain-bajo' → proporcional SOLO en los presets que PIDEN nota corta.
  // POR QUÉ ESE TERCER MODO (2026-09-14). Las tres fracciones globales probadas el 09-10 (0,08,
  // 0,3 y 0,5) salieron SIEMPRE menos bellas y menos limpias, y se decidió dejar el suelo fijo:
  // el cuerpo sostenido de los sintes es parte de la belleza de las mezclas, que se validaron a
  // oído con él dentro. Pero esa medida trata igual dos casos muy distintos:
  //   · un PAD con sustain 0,42 pide cuerpo — el suelo le añade unos dB y queda bonito;
  //   · un PLUCK con sustain 0,08 pide lo CONTRARIO, que la nota caiga, y el suelo lo sostiene
  //     +31 dB por encima de su diseño. Eso no es "más cuerpo", es otro instrumento: un pluck
  //     convertido en organillo (candidato al "suena a teclado" que se oyó en house).
  // Este modo corrige solo el segundo: por debajo de SUSTAIN_QUE_PIDE_CAER el suelo pasa a ser
  // proporcional a SU pico (como la ruta sample desde el 07-31), y de ahí para arriba no cambia
  // nada. Así se respeta el preset sin tocar el colchón del que viene la belleza.
  // Alcance real: SOLO 3 presets synth de 28 — pluck (0,08), banjo (0,14) y bell (0,15).
  //
  // Y AUN ASÍ SE CAE (medido 2026-09-14, house en el clímax, 2 semillas, control en la misma
  // tanda): serio +0,17 y moderno +0,10 y amplio +0,13 (2/2 a favor los tres), pero **bello
  // −0,14 y limpio −0,39, 0 de 2 a favor** — el MISMO patrón que dieron las tres fracciones
  // globales el 09-10. Espectralmente, la presencia cae 3,5 y 2,7 dB: esos presets cortos,
  // sostenidos, eran buena parte del brillo de house.
  // Conclusión, ya con dos alcances distintos y semillas distintas: el suelo fijo se queda.
  // El cuerpo sostenido de los sintes es parte de la belleza de estas mezclas, no un fallo que
  // corregir — y la hipótesis de "acotarlo al preset que pide caer" queda descartada también.
  // No hace falta volver a probar esto sin una razón nueva.
  const SUSTAIN_QUE_PIDE_CAER = 0.15;
  const valorSueloSustain = window.SUELO_SUSTAIN_PROPORCIONAL;
  const sustainDelPreset = cfg.sustain || 0.42;
  const soloEnPresetsCortos = valorSueloSustain === 'sustain-bajo';
  const fraccionSueloSustain = (typeof valorSueloSustain === 'number' && valorSueloSustain > 0)
    ? Math.min(1, valorSueloSustain)
    : (valorSueloSustain === true ? 0.08
      : (soloEnPresetsCortos && sustainDelPreset <= SUSTAIN_QUE_PIDE_CAER ? 0.08 : null));
  // EL FADER DEL USUARIO MANDA EN EL SOSTENIDO (2026-10-06, el usuario: «el volumen no funciona con el
  // bajo hasta que lo bajas a 0… o igual es con todo»). Medido en techno con el fader de 1 a 0,25:
  // bajo −2,3 dB, acordes −2,5, bajo medio −1,3 (esperados −12), y a cero sí calla. La causa es este
  // suelo FIJO de 0,14: el ataque sigue al fader pero el sostenido no, y en los presets que sostienen
  // el sostenido ES el nivel. El suelo fijo se queda para la mezcla autónoma (decisión de oído del
  // 09-14: el cuerpo sostenido es parte de la belleza de esas mezclas), pero mientras el usuario
  // sujeta ese fader (isChannelVolumeUserHeld, 240 s) el suelo se escala con él: el fader hace lo que
  // dice. Knob: window.FADER_MANDA_EN_SOSTENIDO = false.
  // Con el fader en el NODO (10-06) este suelo vuelve a ser fijo; la excepción queda para quien apague el nodo.
  const faderSujetadoPorElUsuario = window.FADER_MELODICO_EN_NODO === false && window.FADER_MANDA_EN_SOSTENIDO !== false
    && typeof window.isChannelVolumeUserHeld === 'function' && window.isChannelVolumeUserHeld(requestedTrackId);
  // El rodante de goa no lleva suelo: su sostenido es el «tuk» que cae, no cuerpo de colchón.
  // × la corrección por instrumento de la tabla objetivo (mix-target-table, getMixConvergeMul.delInstrumento): solo baja.
  const sueloDelInstrumento = window.getMixConvergeMul && typeof window.getMixConvergeMul.delInstrumento === 'function'
    ? window.getMixConvergeMul.delInstrumento(generoActual, requestedTrackId) : 1;
  // EL GOLPE DE TECHNO SECO FUERA DEL PICO (2026-11-04, el usuario: «más aplastado… desaplanar un poco»). El proceso de
  // talea cae a propósito ENTRE los bombos; con este suelo el pluck (sostenido 0,1 del preset) se quedaba sonando y
  // llenaba el hueco: medido en bunker, −0,9 dB de rango entre golpe y hueco. En groove y build cae seco, como
  // percusión; en el pico conserva el cuerpo (ahí todo empuja).
  const faseDelGolpe = String((window.state || {}).autoComposerMacroPhase || '').toLowerCase();
  const golpeSecoDeTechno = String(requestedTrackId || '') === 'instrument' && String(generoActual || '').toLowerCase() === 'techno'
    && !/^(peak|drop)$/.test(faseDelGolpe);
  const sueloFijoDeSostenido = (rodanteDeGoa || golpeSecoDeTechno) ? 0 : 0.14 * (faderSujetadoPorElUsuario ? sueloDeVolumen(trackVolume) : 1) * sueloQueSigueALaMezcla(generoActual, requestedTrackId) * sueloDelInstrumento * (window.getMixConvergeMul?.sostenidoDelSolista?.(generoActual, requestedTrackId) ?? 1);
  const envSustainLevel = fraccionSueloSustain !== null
    ? Math.max(synthPeak * fraccionSueloSustain, sustainDelPreset * synthPeak)
    : Math.max(sueloFijoDeSostenido, sustainDelPreset * synthPeak);
  const envRelease = Math.max(0.06, Math.min(0.3, cfg.release || 0.25));
  
  const gain = vozWorklet ? null : audioCtx.createGain();
  const envolvente = vozWorklet ? vozWorklet.envolvente : gain.gain;
  // Guard: todos los valores del envelope deben ser finitos positivos antes
  // de llamar a setValueAtTime/exponentialRampToValueAtTime.
  // OJO: el respaldo NO puede ser 0,3 — con una pista apagada synthPeak vale ~0 y ese respaldo
  // la devolvía a volumen casi pleno. Es un guarda contra NaN, no un nivel por defecto.
  const safePeak = (Number.isFinite(synthPeak) && synthPeak > 0) ? synthPeak : 0.00002;
  const safeSustain = (Number.isFinite(envSustainLevel) && envSustainLevel > 0) ? envSustainLevel : 0.00002;
  const safeAttack = (Number.isFinite(synthAttack) && synthAttack > 0) ? synthAttack : 0.01;
  const safeDecay = (Number.isFinite(envDecay) && envDecay > 0) ? envDecay : 0.1;
  const safeDuration = (Number.isFinite(synthDuration) && synthDuration > 0.05) ? synthDuration : 0.5;
  const safeRelease = (Number.isFinite(envRelease) && envRelease > 0) ? envRelease : 0.2;
  
  envolvente.setValueAtTime(0.0001, time);
  // Tiempos del envelope MONÓTONOS aunque la nota sea más corta que attack+decay+release:
  // se comprime cada fase para que SIEMPRE quepa el release antes del final de la nota.
  // Antes, con notas cortas y presets largos (pad/darkpad/cello), el sustain se programaba
  // DESPUÉS del release (eventos fuera de orden temporal) → click/zumbido en el release.
  const envReleaseEnd = time + safeDuration - 0.003;
  // Attack: subir al pico
  const envAttackEnd = Math.min(time + safeAttack, envReleaseEnd);
  envolvente.exponentialRampToValueAtTime(safePeak, envAttackEnd);
  // Decay: bajar al nivel de sustain
  const envDecayEnd = Math.min(envAttackEnd + safeDecay, envReleaseEnd);
  envolvente.exponentialRampToValueAtTime(Math.max(0.001, safeSustain), envDecayEnd);
  // Sustain: mantener nivel hasta cerca del final (acotado entre el decay y el release)
  const sustainEndTime = Math.min(Math.max(envDecayEnd, time + safeDuration - safeRelease), envReleaseEnd);
  envolvente.setValueAtTime(Math.max(0.001, safeSustain), sustainEndTime);
  // Release: exponencial a nivel bajo, luego lineal a cero absoluto (evita clicks)
  const synthReleaseFloor = Math.max(safeSustain * 0.01, 0.00001);
  envolvente.exponentialRampToValueAtTime(synthReleaseFloor, envReleaseEnd);
  envolvente.linearRampToValueAtTime(0, time + safeDuration);
  
  // RED DE BACKSTOP de la voz: TODOS los nodos auxiliares (drift/leslie/sub/osc3/
  // unísono/noise/click) se apuntan aquí además de su propio onended. La liberación
  // única del final (liberarVozSynth) los barre aunque su onended individual no
  // llegue nunca (ctx suspendido/throttled) — sin esto quedaban colgados del grafo.
  const nodosAuxiliaresVoz = [];
  const extraSynthNodes = [];
  const organDrawbarNodes = []; // limpieza en onended
  // La afinación de los dos osciladores principales (frecuencia, slide del acid, pitchEnv) se programa
  // igual sobre los OscillatorNode nativos o sobre el AudioParam `frecuencia` del worklet.
  const slideFromMidi = Number(options.slideFromMidi) || 0;
  const slideEnRango = slideFromMidi >= 24 && slideFromMidi <= 96;
  const alturaDeOrigenDelSlide = slideEnRango ? alturaQueSuena(slideFromMidi) : alturaDeLaVoz;
  const slideActivo = slideEnRango && alturaDeOrigenDelSlide !== alturaDeLaVoz;
  const programarFrecuenciaDeLaVoz = (parametrosDeFrecuencia) => {
    for (const parametro of parametrosDeFrecuencia) parametro.setValueAtTime(frequency, time);
    if (slideActivo) {
      const frecuenciaDesde = midiToFrequency(alturaDeOrigenDelSlide);
      const slideSec = Math.max(0.03, Math.min(0.2, Number(window.ACID_SLIDE_SEC) || 0.08));
      for (const parametro of parametrosDeFrecuencia) {
        parametro.setValueAtTime(frecuenciaDesde, time);
        parametro.exponentialRampToValueAtTime(frequency, time + slideSec);
      }
    }
    if (!slideActivo && cfg.pitchEnv && Number.isFinite(Number(cfg.pitchEnv.fromSemis))) {
      const frecuenciaArranque = frequency * Math.pow(2, Number(cfg.pitchEnv.fromSemis) / 12);
      const barridoSec = Math.max(0.02, Math.min(0.5, Number(cfg.pitchEnv.decay) || 0.1));
      for (const parametro of parametrosDeFrecuencia) {
        parametro.setValueAtTime(frecuenciaArranque, time);
        parametro.exponentialRampToValueAtTime(frequency, time + barridoSec);
      }
    }
  };
  const spread = state.instrumentSpread;
  const isMonoSubPreset = (cfg.subGain ?? 0) >= 0.4 && (cfg.detune || 0) === 0;
  const oscSpread = isMonoSubPreset ? 0 : spread;
  const analogDriftOn = true;
  const driftCentsGlobal = analogDriftOn
    ? Math.max(0, Math.min(12, Number.isFinite(Number(window.ANALOG_DRIFT_CENTS)) ? Number(window.ANALOG_DRIFT_CENTS) : 4))
    : 0;
  const driftCents = (frente0 && Number.isFinite(Number(cfg.drift)))
    ? Math.max(0, Math.min(20, Number(cfg.drift))) : driftCentsGlobal;
  const dadoSynthRiff = (window.RiffGrabado && window.RiffGrabado.activo(requestedTrackId))
    ? (sal) => window.RiffGrabado.dado(sal, midiPedido, window.RiffGrabado.posEnCompas(time))
    : null;
  let contadorJitterRiff = 0;
  const randomJitterCents = () => (((dadoSynthRiff ? dadoSynthRiff(10 + (contadorJitterRiff += 1)) : AzarDeAudio.tirar()) - 0.5) * 2 * driftCents); // ±driftCents
  const detuneDeLaVozExtra = Number.isFinite(Number(options._sectionDetuneCents))
    ? Number(options._sectionDetuneCents) : 0;
  const aperturaPreset = (frente0 && Number.isFinite(Number(cfg.spread))) ? Math.max(0, Math.min(1, Number(cfg.spread))) : null;
  const movilSinUnison = ((typeof isRealMobileAudioDevice === "function")
    ? isRealMobileAudioDevice()
    : (typeof IS_MOBILE_DEVICE !== "undefined" && IS_MOBILE_DEVICE))
    && window.__RADIO_RIQUEZA_LUJO !== true;
  const extraUnisonVoices = Math.min(4, Math.max(0, Math.floor(Number(cfg.voices)) - 3));
  const hayTerceraVoz = !isOrganVoice && Number(cfg.voices) >= 3 && !window.__VOZ_ECONOMICA;
  if (hayTerceraVoz && extraUnisonVoices > 0 && gobernarCarga) {
    const proteccionDeEstres = typeof audioStressProtectionActive !== "undefined" && audioStressProtectionActive;
    const motivo = window.SUPERSAW_UNISON === false ? "apagado" : (movilSinUnison ? "movil"
      : (vozConCarga ? (proteccionDeEstres ? "cargaConProteccion" : "carga") : "completas"));
    window.ContadorDeAbanico.anotar({ genero: generoActual || state.autoComposerGenre, pista: String(requestedTrackId || "?"),
      preset: effectivePreset, motivo, vocesActivas: activeInstrumentVoiceCount, topeDeVoces: runtimeMaxInstrumentVoices });
  }
  const abanicoActivo = extraUnisonVoices > 0 && !movilSinUnison && !vozConCarga && window.SUPERSAW_UNISON !== false;
  let osc1 = null, osc2 = null, pan1 = null, pan2 = null, lfoOsc = null, lfoDepth = null;
  if (vozWorklet) {
    programarFrecuenciaDeLaVoz([vozWorklet.frecuencia]);
    vozWorklet.armar({ cfg, frequency, time, synthDuration, maqamCents, detuneDeLaVozExtra, oscSpread, spread, aperturaPreset, trackPan,
      driftCents, randomJitterCents, dadoSynthRiff, vozBajoCarga, abanicoActivo, synthCutoff,
      lfoRate: state.instrumentLfoRate, lfoDepth: state.instrumentLfoDepth, vozEconomica: !!window.__VOZ_ECONOMICA });
  } else {
  osc1 = audioCtx.createOscillator();
  osc2 = audioCtx.createOscillator();
  osc1.type = cfg.wave1;
  osc2.type = cfg.wave2;
  // AFINACIÓN POR BLOQUE (12-21, cortes al mezclar): con deriva o Leslie en `detune` el oscilador recalcula su frecuencia por
  // muestra (offline, 24 voces: 12,2 % frente a 7,6 % por bloque; escalones a ≤ −63 dB). Voz cantada y silbido, por muestra (vibrato hondo).
  const ritmoDeAfinacion = /^(formante|silbido)$/.test(String(cfg.motor || "")) ? "a-rate" : "k-rate";
  osc1.detune.automationRate = osc2.detune.automationRate = ritmoDeAfinacion;
  // Frente 0 — SINCRONÍA DE OSCILADORES aproximada (`sync: { ratio }`): Web Audio no puede
  // reiniciar un oscilador con otro, pero el espectro de una sierra sincronizada es conocido
  // —armónicos del maestro con un pico de formante en el ratio del esclavo— y cabe en una
  // PeriodicWave por ratio (caché por contexto). Es el lead de hard techno y el acid agresivo.
  if (frente0 && !vozBajoCarga && !window.__VOZ_ECONOMICA && cfg.sync && Number.isFinite(Number(cfg.sync.ratio)) && typeof periodicWaveDeSync === "function") {
    try { osc1.setPeriodicWave(periodicWaveDeSync(audioCtx, Number(cfg.sync.ratio))); } catch (e) { window.RedDeFallos?.avisar(e, 'sync.periodicWave'); }
  }
  programarFrecuenciaDeLaVoz([osc1.frequency, osc2.frequency]);
  osc1.detune.value = -(oscSpread * 0.5) + maqamCents + randomJitterCents() + detuneDeLaVozExtra;
  osc2.detune.value = cfg.detune + oscSpread * 0.5 + maqamCents + randomJitterCents() + detuneDeLaVozExtra;

  // ============================================================================
  // ÓRGANO ADITIVO HAMMOND (síntesis de drawbars, afinación PERFECTA, SIN samples)
  // ----------------------------------------------------------------------------
  // PROBLEMA QUE RESUELVE: (1) el sample Hammond DESAFINA (drawbars = tonos ambiguos
  // que al pitch-shiftear baten en acordes → "pesado y sucio"); (2) el synth genérico
  // (wave1/wave2 triangle/square) "no suena a órgano". SOLUCIÓN: 9 osciladores SINE,
  // cada uno en un múltiplo EXACTO de f0 (los pies del Hammond) → afinación perfecta
  // y timbre aditivo real. Todos derivan de `frequency` (= midiToFrequency(midi), la
  // frecuencia exacta de la nota), SIN detune entre drawbars → no hay beating interno.
  //
  // Verificación de afinación: una nota MIDI N produce energía SOLO en f0·(múltiplo),
  // donde f0 = frequency. El drawbar 8' (×1.0) pone el fundamental EXACTO en f0.
  const organDrawbarOscs = []; // referencias para que el Leslie module su detune
  if (isOrganVoice) {
    // Pies Hammond → multiplicador de f0. Orden estándar de las 9 barras:
    // 16'   5⅓'   8'    4'    2⅔'   2'    1⅗'   1⅓'   1'
    const drawbarMultiples = [0.5, 1.5, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 8.0];
    // Registro por defecto tipo BLUES/ROCK ("88 8000 000" relajado): fundamental fuerte
    // (8'), sub-octava (16') y la quinta (5⅓') que dan el cuerpo Hammond clásico, más
    // un toque de 4'/2' para brillo. Amplitudes relativas 0..1 por drawbar.
    // Configurable en vivo con window.ORGAN_DRAWBARS (array de 9 amplitudes 0..1).
    const defaultDrawbarAmps = [0.85, 0.55, 1.0, 0.65, 0.18, 0.30, 0.0, 0.0, 0.20];
    let drawbarAmps = defaultDrawbarAmps;
    if (Array.isArray(window.ORGAN_DRAWBARS) && window.ORGAN_DRAWBARS.length === 9) {
      drawbarAmps = window.ORGAN_DRAWBARS.map((amplitud) => {
        const valor = Number(amplitud);
        return Number.isFinite(valor) ? Math.max(0, Math.min(1, valor)) : 0;
      });
    }
    // NORMALIZACIÓN ANTI-SATURACIÓN: la suma de N sines en fase puede llegar a sumar
    // todas sus amplitudes (clipping). Escalamos el bus del órgano por 1/√(ΣampActivas)
    // (suma incoherente de osciladores ~ raíz de la energía) → nivel estable sin importar
    // cuántos drawbars haya abiertos ni a qué amplitud. Suelo en 1 para no dividir por <1.
    const sumaAmplitudes = drawbarAmps.reduce((acc, amplitud) => acc + amplitud, 0);
    const normalizacionDrawbars = 1 / Math.sqrt(Math.max(1, sumaAmplitudes));
    // Nodo suma de los drawbars (sustituye a pan1/pan2 de la voz genérica). El órgano
    // es mono-centrado; el MOVIMIENTO estéreo lo da el Leslie (LFO de pitch) más abajo.
    const organSum = audioCtx.createGain();
    organSum.gain.value = normalizacionDrawbars;
    const organPan = audioCtx.createStereoPanner();
    organPan.pan.value = clamp(trackPan, -1, 1);
    organSum.connect(organPan);
    organDrawbarNodes.push(organSum, organPan);
    // UN OSCILADOR POR NOTA, NO UNO POR TIRADOR (12-21: cortes en reggae, el órgano tenía ~68 osciladores vivos). Los
    // pies son múltiplos de medio f0: la suma de los senos es UNA onda periódica de fundamental f0/2 (wavetable.js).
    // Misma onda y afinación exacta (no baten); el maqamCents y el Leslie mueven la onda entera, como antes cada tirador.
    if (sumaAmplitudes > 0) {
      const drawbarOsc = audioCtx.createOscillator();
      drawbarOsc.setPeriodicWave(window.Wavetable.ondaDeTiradores(audioCtx, drawbarMultiples, drawbarAmps));
      // Fijada, no programada: programada, el primer bloque suena a 440 Hz y cada armónico arranca con otra fase.
      drawbarOsc.frequency.value = frequency * 0.5;
      drawbarOsc.detune.value = maqamCents;
      drawbarOsc.detune.automationRate = "k-rate";   // el Leslie, por bloque (ver osc1)
      drawbarOsc.connect(organSum);
      drawbarOsc.start(time);
      drawbarOsc.stop(time + Math.max(0.06, synthDuration));
      drawbarOsc.onended = () => {
        try { drawbarOsc.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      };
      organDrawbarNodes.push(drawbarOsc);
      organDrawbarOscs.push(drawbarOsc); // el Leslie modula su detune (abajo)
    }
  }

  // LFO de drift lento (respiración de afinación). Frecuencia distinta por voz para que
  // cada nota derive a su propio ritmo; profundidad leve. Suma a osc1/osc2 (y osc3 abajo).
  let driftDepth = null;
  if (driftCents > 0 && !vozBajoCarga) {
    const driftLfo = audioCtx.createOscillator();
    driftLfo.type = "sine";
    driftLfo.frequency.setValueAtTime(0.08 + (dadoSynthRiff ? dadoSynthRiff(20) : AzarDeAudio.tirar()) * 0.27, time); // 0.08–0.35 Hz
    driftDepth = audioCtx.createGain();
    driftDepth.gain.setValueAtTime(driftCents * 0.6, time); // ±~60% del jitter de respiración
    driftLfo.connect(driftDepth);
    driftDepth.connect(osc1.detune);
    driftDepth.connect(osc2.detune);
    driftLfo.start(time);
    driftLfo.stop(time + Math.max(0.06, synthDuration));
    driftLfo.onended = () => {
      try { driftLfo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { driftDepth.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
    nodosAuxiliaresVoz.push(driftLfo, driftDepth);
  }

  // LESLIE del órgano (carácter HAMMOND): el órgano synth sonaba estático/sin alma
  // ("le falta carácter Hammond"). Un LFO de pitch ~5.4 Hz sobre AMBOS osciladores da el
  // chorus-vibrato del altavoz Leslie rotatorio (el "bamboleo" que identifica al Hammond).
  // Mismo patrón que el drift de arriba (LFO→detune + limpieza en onended). Solo organ.
  // Tunable: window.ORGAN_LESLIE=false (off), ORGAN_LESLIE_RATE (Hz), ORGAN_LESLIE_CENTS.
  if (String(effectivePreset).toLowerCase() === "organ") {
    const leslieLfo = audioCtx.createOscillator();
    leslieLfo.type = "sine";
    const leslieRate = Number.isFinite(Number(window.ORGAN_LESLIE_RATE)) ? Number(window.ORGAN_LESLIE_RATE) : 5.4;
    leslieLfo.frequency.setValueAtTime(leslieRate, time);
    const leslieDepth = audioCtx.createGain();
    const leslieCents = Number.isFinite(Number(window.ORGAN_LESLIE_CENTS)) ? Number(window.ORGAN_LESLIE_CENTS) : 9;
    leslieDepth.gain.setValueAtTime(leslieCents, time);
    leslieLfo.connect(leslieDepth);
    if (isOrganVoice && organDrawbarOscs.length > 0) {
      // Órgano aditivo: el Leslie bambolea el pitch de TODOS los drawbars al unísono
      // (el altavoz rotatorio mueve todo el armónico junto). osc1/osc2 no suenan aquí.
      for (let i = 0; i < organDrawbarOscs.length; i += 1) {
        leslieDepth.connect(organDrawbarOscs[i].detune);
      }
    } else {
      leslieDepth.connect(osc1.detune);
      leslieDepth.connect(osc2.detune);
    }
    leslieLfo.start(time);
    leslieLfo.stop(time + Math.max(0.06, synthDuration));
    leslieLfo.onended = () => {
      try { leslieLfo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { leslieDepth.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
    nodosAuxiliaresVoz.push(leslieLfo, leslieDepth);
  }

  pan1 = audioCtx.createStereoPanner();
  pan2 = audioCtx.createStereoPanner();
  pan1.pan.value = clamp((aperturaPreset != null ? -aperturaPreset * 0.5 : -spread / 28) + trackPan, -1, 1);
  pan2.pan.value = clamp((aperturaPreset != null ? aperturaPreset * 0.5 : spread / 28) + trackPan, -1, 1);
  
  lfoOsc = audioCtx.createOscillator();
  lfoDepth = audioCtx.createGain();
  lfoOsc.type = "sine";
  lfoOsc.frequency.setValueAtTime(state.instrumentLfoRate, time);
  // Profundidad del LFO de cutoff ESCALADA al cutoff (máx 40% de synthCutoff): el ×1400
  // fijo de antes, con instrumentLfoDepth alto (0.22-0.6), barría hasta ±840 Hz y en
  // presets de cutoff bajo (sub 700/acid 850/infernalbass 1100) casi cerraba el filtro en
  // el valle → bombeo/"wah" antinatural en bajos. La rama de SAMPLE ya se bajó por esto.
  lfoDepth.gain.setValueAtTime(state.instrumentLfoDepth * Math.min(1400, synthCutoff * 0.4), time);
  if (!window.__VOZ_ECONOMICA) {
    lfoOsc.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);
    if (ladderStage) lfoDepth.connect(ladderStage.frequency); // la cascada respira igual
  }
  
  // Tiempo de parada de los osciladores extra (igual que osc1/osc2 más abajo).
  const voiceStopTime = time + Math.max(0.06, synthDuration);
  // Nodos extra de síntesis (FM/PWM) — se limpian en osc1.onended.
  // FM REAL (2 operadores, cfg.fm): un oscilador MODULADOR mueve la frecuencia del
  // portador (osc1/osc2 sine) → bandas laterales metálicas/de campana de verdad, no
  // la suma aditiva sine+square de antes. El índice de modulación escala con la
  // frecuencia (brillo constante en todo el registro) y DECAE → el "ding" del DX7.
  if (cfg.fm && audioCtx) {
    const fmRatio = Number(cfg.fm.ratio) || 2;
    const fmIndex = Number(cfg.fm.index) || 2;
    const modulator = audioCtx.createOscillator();
    modulator.type = cfg.fm.wave || "sine";
    modulator.frequency.setValueAtTime(frequency * fmRatio, time);
    const modGain = audioCtx.createGain();
    const peakDeviation = fmIndex * frequency * fmRatio;
    modGain.gain.setValueAtTime(peakDeviation, time);
    // El índice cae a ~12% → ataque brillante que se apaga al fundamental (campana).
    const fmDecay = Math.max(0.04, Number(cfg.fm.decay) || 0.3);
    modGain.gain.setTargetAtTime(peakDeviation * 0.12, time, fmDecay);
    modulator.connect(modGain);
    modGain.connect(osc1.frequency);
    modGain.connect(osc2.frequency); // ambos portadores reciben la modulación
    modulator.start(time);
    modulator.stop(voiceStopTime);
    modulator.onended = () => {
      try { modulator.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { modGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
    extraSynthNodes.push(modulator, modGain);
  }

  // PWM REAL (cfg.pwm): el ancho de pulso de osc1 oscila despacio → el "shimmer" de
  // pads/strings analógicos. Técnica clásica Web Audio: pulse = saw − saw_retrasado;
  // el retraso (delayTime) = ancho de pulso, y un LFO lo modula. osc1 (ya sawtooth)
  // es uno de los saws; un clon idéntico (mismo detune) pasa por el delay, se invierte
  // y se SUMA → onda pulse de ancho variable. Solo desktop (3 nodos extra/voz).
  // Opt-out: window.PWM_ENABLED = false.
  let osc1Output = osc1; // por defecto osc1 va directo a pan1
  if (cfg.pwm && window.PWM_ENABLED !== false && !movilSinPwm && audioCtx && osc1.type === "sawtooth") {
    const sawClone = audioCtx.createOscillator();
    sawClone.type = "sawtooth";
    sawClone.frequency.setValueAtTime(frequency, time);
    sawClone.detune.value = osc1.detune.value; // misma afinación/jitter que osc1
    sawClone.detune.automationRate = ritmoDeAfinacion; if (driftDepth) driftDepth.connect(sawClone.detune);
    const pwDelay = audioCtx.createDelay(0.05);
    const baseDelay = Math.min(0.04, 0.5 / Math.max(40, frequency)); // 50% duty = medio periodo
    pwDelay.delayTime.setValueAtTime(baseDelay, time);
    const pwmLfo = audioCtx.createOscillator();
    pwmLfo.type = "sine";
    pwmLfo.frequency.setValueAtTime(Number(cfg.pwm.rate) || 0.4, time);
    const pwmDepthGain = audioCtx.createGain();
    // El vaivén del ancho no debe cerrar el pulso del todo (depth < baseDelay).
    pwmDepthGain.gain.setValueAtTime((Number(cfg.pwm.depth) || 0.3) * baseDelay * 0.9, time);
    pwmLfo.connect(pwmDepthGain);
    pwmDepthGain.connect(pwDelay.delayTime);
    const pwmInvert = audioCtx.createGain();
    pwmInvert.gain.value = -1;
    const pwmSum = audioCtx.createGain();
    sawClone.connect(pwDelay);
    pwDelay.connect(pwmInvert);
    pwmInvert.connect(pwmSum);
    osc1.connect(pwmSum);
    osc1Output = pwmSum; // la suma (pulse) sustituye a osc1 hacia pan1
    pwmLfo.start(time);
    pwmLfo.stop(voiceStopTime);
    sawClone.start(time);
    sawClone.stop(voiceStopTime);
    sawClone.onended = () => {
      try { sawClone.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { pwDelay.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { pwmInvert.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { pwmSum.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { pwmLfo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { pwmDepthGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
    extraSynthNodes.push(sawClone, pwDelay, pwmInvert, pwmSum, pwmLfo, pwmDepthGain);
  }

  // Para el órgano aditivo, la fuente de sonido son los drawbars (organPan → gain),
  // NO osc1/osc2. Estos siguen creándose/arrancándose/limpiándose (la maquinaria de
  // FM/PWM/drift los referencia) pero NO se conectan al panorama → no suenan. El sub
  // y la voz extra (osc3/unison) tampoco aplican al órgano (timbre puro de drawbars).
  // FUENTES DE MOTOR (frentes 0-2 del plan de síntesis): FM, formantes y anillo se montan en
  // montarFuentesDeMotor (misma lógica, con nombre propio; guardián de tamaño de función).
  const fuentesDeMotor = montarFuentesDeMotor({ audioCtx, cfg, silabaDeVoz, pista: requestedTrackId, frente0, isOrganVoice, osc1, osc2, osc1Output, frequency, synthVelocity, time, synthDuration, nodosAuxiliaresVoz, vozConCarga, vozBajoCarga, deslizEscritoSemis: slideActivo && /koto/.test(String(selectedPreset || '')) ? alturaDeOrigenDelSlide - alturaDeLaVoz : 0 });   // el oshide del koto (cuerda-fisica.js)
  osc1Output = fuentesDeMotor.osc1Output;
  const vozFm = fuentesDeMotor.vozFm;
  const vozFormante = fuentesDeMotor.vozFormante;
  if (isOrganVoice && organDrawbarNodes.length > 0) {
    // organSum es organDrawbarNodes[0], organPan es organDrawbarNodes[1].
    organDrawbarNodes[1].connect(gain);
  } else {
    osc1Output.connect(pan1);
    if (!vozFormante && !vozFm) osc2.connect(pan2);   // formantes: osc2 entra por el tracto; FM: osc2 no suena
  }

  if (!isOrganVoice && (cfg.subGain ?? 0) > 0) {
    const subOsc = audioCtx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(Math.max(30, frequency / 2), time);
    const subGain = audioCtx.createGain();
    subGain.gain.setValueAtTime(cfg.subGain, time);
    subOsc.connect(subGain);
    subGain.connect(gain);
    subOsc.start(time);
    subOsc.stop(time + Math.max(0.06, synthDuration));
    subOsc.onended = () => {
      try { subOsc.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { subGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
    nodosAuxiliaresVoz.push(subOsc, subGain);
  }

  // VOZ EXTRA (supersaw/reese): un 3er oscilador MUY desafinado al otro lado →
  // ancho y grueso de verdad (2 saws solas suenan finas). cfg.voices >= 3.
  // El órgano aditivo NO usa esto (su timbre son los 9 drawbars sine puros).
  // VOZ ECONÓMICA (radio nivel>=2): la voz extra se cae — osc3+pan3+gain POR NOTA
  // era el sobrecoste que hundía dubstep/breakbeat en móvil (reese a 16ths: medido
  // ~1000 osciladores y ~290 paneos por trozo de 2 compases, el doble que hardcore,
  // 07-17 "dubstep aún produce cortes"). Con 2 saws desafinadas el reese conserva
  // el beating; pierde anchura — fidelidad por música, como el resto del nivel.
  if (hayTerceraVoz && !vozFm) {
    const osc3 = audioCtx.createOscillator();
    if (cfg.wave1 === "sawtooth") { window.Wavetable.otraNotaDeFaseLibre(); osc3.setPeriodicWave(sierraDeFaseLibre(audioCtx, 0)); } else osc3.type = cfg.wave1;   // fase libre (JP-8000)
    osc3.frequency.setValueAtTime(frequency, time);
    osc3.detune.value = -(Number(cfg.detune) || 12) * 0.85 + maqamCents + randomJitterCents();
    osc3.detune.automationRate = ritmoDeAfinacion; if (driftDepth) driftDepth.connect(osc3.detune); // misma respiración analógica
    const pan3 = audioCtx.createStereoPanner();
    pan3.pan.value = clamp(trackPan, -1, 1);
    const g3 = audioCtx.createGain();
    g3.gain.value = 0.7;
    osc3.connect(pan3); pan3.connect(g3); g3.connect(vozFormante ? vozFormante.entrada : gain);
    if (vozFormante && vozFormante.vibratoProfundidad) vozFormante.vibratoProfundidad.connect(osc3.detune);
    osc3.start(time);
    osc3.stop(time + Math.max(0.06, synthDuration));
    osc3.onended = () => {
      try { osc3.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { pan3.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      try { g3.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
    };
    nodosAuxiliaresVoz.push(osc3, pan3, g3);

    // SUPERSAW REAL (JP-8000): con cfg.voices >= 5 se añade un ABANICO de unísono
    // (hasta 4 saws más = 7 en total) en ±18%/±57% del spread (Szabo, JP-8000; antes ±40/65 %: centro vacío),
    // paneadas alternadas y más bajas que las centrales → la "sábana" ancha del
    // trance/EDM que 3 osciladores no dan. Solo DESKTOP (4 osc extra por nota es
    // mucho para móvil; ahí el supersaw se queda en 3 voces, como hasta ahora).
    // Señal de móvil REAL (ver movilSinPwm): con el disfraz, un teléfono rendía
    // el abanico completo de 7 osciladores por nota en trance/EDM.
    // __RADIO_RIQUEZA_LUJO: en el render de radio CON MARGEN MEDIDO el abanico vuelve
    // también en móvil — no hay hilo de audio en juego (render offline) y el coste lo
    // vigila la velocidad de pared de la sonda (se recoge solo si el margen cae).
    if (abanicoActivo) {
      const spreadBase = Number(cfg.detune) || 12;
      const fraccionesDetune = [0.18, -0.18, 0.57, -0.57];   // el abanico de Szabo: dos pegadas al centro, dos a media distancia
      for (let vi = 0; vi < extraUnisonVoices; vi += 1) {
        const oscU = audioCtx.createOscillator();
        if (cfg.wave1 === "sawtooth") oscU.setPeriodicWave(sierraDeFaseLibre(audioCtx, vi + 1)); else oscU.type = cfg.wave1;
        oscU.frequency.setValueAtTime(frequency, time);
        oscU.detune.value = spreadBase * fraccionesDetune[vi] + maqamCents + randomJitterCents();
        oscU.detune.automationRate = ritmoDeAfinacion; if (driftDepth) driftDepth.connect(oscU.detune);
        const panU = audioCtx.createStereoPanner();
        // Paneo alternado y progresivo: las voces más desafinadas, más a los lados.
        panU.pan.value = clamp((fraccionesDetune[vi] / 0.65) * (aperturaPreset != null ? 0.8 * aperturaPreset : 0.8) + trackPan, -1, 1);
        const gU = audioCtx.createGain();
        gU.gain.value = 0.5; // laterales más bajas: el centro manda, los lados ensanchan
        oscU.connect(panU); panU.connect(gU); gU.connect(vozFormante ? vozFormante.entrada : gain);
        if (vozFormante && vozFormante.vibratoProfundidad) vozFormante.vibratoProfundidad.connect(oscU.detune);
        oscU.start(time);
        oscU.stop(time + Math.max(0.06, synthDuration));
        oscU.onended = () => {
          try { oscU.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { panU.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
          try { gU.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        };
        nodosAuxiliaresVoz.push(oscU, panU, gU);
      }
    }
  }

  if ((cfg.noise ?? 0) > 0) {
    // Ruido CACHEADO (compartido) en vez de asignar un AudioBuffer nuevo (~7200
    // floats) por nota: reduce el GC churn que provoca pausas/cortes de audio.
    const noiseBuffer = typeof getCachedNoiseBuffer === "function"
      ? getCachedNoiseBuffer(audioCtx, "white")
      : null;
    if (noiseBuffer) {
      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuffer;
      const noiseGain = audioCtx.createGain();
      noiseGain.gain.setValueAtTime(cfg.noise, time);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
      noise.connect(noiseGain);
      noiseGain.connect(gain);
      noise.start(time);
      noise.stop(time + 0.11);
      noise.onended = () => {
        try { noise.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { noiseGain.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      };
      nodosAuxiliaresVoz.push(noise, noiseGain);
    }
  }
  
  pan1.connect(gain);
  pan2.connect(gain);
  gain.connect(filter);
  // Con etapa ladder, la salida de la cadena de filtro es la 2ª etapa.
  if (ladderStage) filter.connect(ladderStage);
  }
  const filterChainOut = vozWorklet ? vozWorklet.nodo : (ladderStage || filter);
  // AMPLI POR VOZ también para la guitarra SYNTH (presets 'guitar'/'guitar-electric-
  // synth'): sin esto el oscilador limpio sonaba a ÓRGANO ("parecen de rock psicodélico de los 60", parafraseado),
  // no a guitarra de rock. Mismo ampli (con sustain) que el sample real. Spanish/
  // classical/nylon se quedan limpias.
  let synthGuitarAmpNodes = [];
  const isSynthElectricGuitar = /guitar/.test(String(effectivePreset || ''))
    && !/(spanish|classical|nylon|acoustic)/.test(String(effectivePreset || ''));
  if (isSynthElectricGuitar && audioCtx) {
    const ampDriveSynth = (state.autoComposerAmpTone && Number.isFinite(state.autoComposerAmpTone.drive))
      ? state.autoComposerAmpTone.drive : 60;
    const reverbSendSynth = (typeof instrumentReverbSend !== 'undefined') ? instrumentReverbSend : null;
    // También aquí amp COMPARTIDO (clave por preset: mismo drive y tono → misma cadena;
    // el paneo va aguas arriba y sobrevive). Fallback al amp por voz si no hay compartido.
    const ampSynthCompartido = getSharedGuitarVoiceAmp(audioCtx, 's:' + String(effectivePreset || 'guitar'), ampDriveSynth, instrumentOutSum || instrumentBus, reverbSendSynth);
    if (ampSynthCompartido) filterChainOut.connect(ampSynthCompartido.input);
    else synthGuitarAmpNodes = connectGuitarVoiceAmp(audioCtx, filterChainOut, ampDriveSynth, instrumentOutSum || instrumentBus, reverbSendSynth);
  } else if (Number(cfg.drive) > 0 && typeof makeDistortionCurve === "function") {
    // DISTORSIÓN POR VOZ (grit real EBM/industrial): waveshaper entre el filtro y el bus
    // cuando el preset pide `drive`. Es el "filo" sucio que el filtro resonante solo no
    // daba ("flojo, nada industrial"). Curva CACHEADA por cantidad de drive (no alocar
    // Float32Array por nota = sin GC churn). driveTrim compensa el subidón de nivel.
    const voiceDrive = Number(cfg.drive);
    if (!triggerInstrumentOneShotAt._driveCurveCache) triggerInstrumentOneShotAt._driveCurveCache = {};
    const driveCache = triggerInstrumentOneShotAt._driveCurveCache;
    // Curva de saturación: TUBE (válvula) con armónicos PARES e impares + asimetría →
    // calidez musical, menos áspera/digital que la curva simétrica (makeDistortionCurve).
    // El comentario de saturation.js: la tube añade even-harmonics que "engordan" sin
    // el filo cortante. Cacheada por modo+drive (key con prefijo) para A/B en runtime.
    const tubeOn = window.SATURATION_CURVES && typeof window.SATURATION_CURVES.tube === "function";
    const driveKey = (tubeOn ? "t" : "c") + voiceDrive.toFixed(2);
    if (!driveCache[driveKey]) {
      driveCache[driveKey] = tubeOn
        ? window.SATURATION_CURVES.tube(1 + voiceDrive * 7)
        : makeDistortionCurve(voiceDrive * 55);
    }
    const voiceShaper = shaperDeVoz(audioCtx);
    voiceShaper.curve = driveCache[driveKey];
    // ANTI-ALIASING del BAJO GRAVE saturado (oído 07-22 "el grave de industrial petardea a
    // veces"): un waveshaper con drive sobre una nota GRAVE (infernalbass/reese/sub/wobble)
    // genera armónicos que suben muy por encima de Nyquist; a 2x oversample los que superan
    // Fs/2 se DOBLAN → aliasing = petardeo/crackle metálico intermitente (peor cuanto más
    // grave la nota). La guitarra ya usa 4x por esto mismo. 4x para los presets de bajo grave
    // (una voz, no polifonía densa → el coste extra es asumible) limpia el petardeo SIN tocar
    // el growl. El resto (leads/acid medio-agudo) se queda en 2x.
    const esBajoGraveSaturado = /(infernalbass|reese|wobble)/.test(String(effectivePreset || ""))
      || /^sub$/.test(String(effectivePreset || ""));
    voiceShaper.oversample = window.oversampleDeVoz?.(esBajoGraveSaturado ? "4x" : "2x") ?? (esBajoGraveSaturado ? "4x" : "2x");
    const driveTrim = audioCtx.createGain();
    // TRIM POST-DRIVE MEDIDO (sonda preset-loudness 2026-07-08): acid −11.3 dB
    // y distorted −12.6 vs núcleo de la paleta −22.5 (+11 dB de exceso), y el
    // amp de ENTRADA no puede bajarlos (el saturador normaliza: 0.42→0.30 no
    // movió nada). La única palanca de nivel es aquí, DESPUÉS del shaper.
    // −6 dB ≈ la mitad del exceso: el 303 sigue mordiendo, ya no aplasta.
    const POST_DRIVE_LOUDNESS_TRIM_BY_PRESET = { acid: 0.5, distorted: 0.55 };
    const postDriveLoudnessTrim = (Number(POST_DRIVE_LOUDNESS_TRIM_BY_PRESET[String(effectivePreset)]) || 1) * (effectivePreset === 'infernalbass' && String(state.autoComposerGenre || '').toLowerCase() === 'dark' ? 0.65 : 1);   // DARK (12-12): su bajo sonaba ~10 dB sobre cada una de las demás voces y tapaba la campana; vive en el suelo de pico, así que solo baja aquí, tras el saturador
    // El acento de la 303 empuja AQUÍ, detrás del saturador (acento-303.js): delante, el saturador se lo come.
    const empujeDelAcento = effectivePreset === "acid" && window.Acento303?.empuje ? window.Acento303.empuje({ options, velocity }) : 1;
    driveTrim.gain.value = (1 / (1 + voiceDrive * 0.9)) * postDriveLoudnessTrim * empujeDelAcento;
    filterChainOut.connect(voiceShaper);
    voiceShaper.connect(driveTrim);
    const canalDeLaVozSaturada = salidaDeVozMelodica(audioCtx, requestedTrackId, instrumentBus); driveTrim.connect(effectivePreset === "acid" && window.Acento303?.efectos ? window.Acento303.efectos.entrada(audioCtx, canalDeLaVozSaturada, time) : canalDeLaVozSaturada);   // la 303, por sus efectos (efectos-de-la-303.js)
    synthGuitarAmpNodes = [voiceShaper, driveTrim]; // limpieza en onended
  } else if (isOrganVoice && (Number.isFinite(Number(window.ORGAN_DRIVE)) ? Number(window.ORGAN_DRIVE) : 0) > 0) {
    // OVERDRIVE SUAVE del órgano (carácter Hammond+Leslie "empujado", como un B3 por
    // un ampli a medio gas): un waveshaper LEVE engorda con armónicos pares, pero
    // DOMADO por un lowpass "cabinet" para no ensuciar/chillar (el sample sonaba sucio;
    // aquí el grit es controlado). Default leve (0.12). Opt-out: window.ORGAN_DRIVE=0.
    const organDrive = Number.isFinite(Number(window.ORGAN_DRIVE)) ? Math.max(0, Math.min(1, Number(window.ORGAN_DRIVE))) : 0;
    const tubeOrgan = window.SATURATION_CURVES && typeof window.SATURATION_CURVES.tube === "function";
    if (!triggerInstrumentOneShotAt._organDriveCurveCache) triggerInstrumentOneShotAt._organDriveCurveCache = {};
    const organDriveCache = triggerInstrumentOneShotAt._organDriveCurveCache;
    const organDriveKey = (tubeOrgan ? "t" : "c") + organDrive.toFixed(2);
    if (!organDriveCache[organDriveKey]) {
      organDriveCache[organDriveKey] = tubeOrgan
        ? window.SATURATION_CURVES.tube(1 + organDrive * 3) // empuje SUAVE (×3, no ×7 como el grit de banda)
        : (typeof makeDistortionCurve === "function" ? makeDistortionCurve(organDrive * 22) : null);
    }
    const organShaper = shaperDeVoz(audioCtx);
    if (organDriveCache[organDriveKey]) organShaper.curve = organDriveCache[organDriveKey];
    organShaper.oversample = "2x";
    // Cabinet: lowpass que DOMA los agudos ásperos que mete el waveshaper (sin esto
    // el drive "ensucia"). Mantiene el cuerpo del órgano, recorta el filo digital.
    const organCab = audioCtx.createBiquadFilter();
    organCab.type = "lowpass";
    organCab.frequency.value = Number.isFinite(Number(window.ORGAN_CAB_HZ)) ? Number(window.ORGAN_CAB_HZ) : 3200;
    organCab.Q.value = 0.5;
    const organDriveTrim = audioCtx.createGain();
    organDriveTrim.gain.value = 1 / (1 + organDrive * 0.6); // compensa el subidón del shaper
    filterChainOut.connect(organShaper);
    organShaper.connect(organCab);
    organCab.connect(organDriveTrim);
    organDriveTrim.connect(salidaDeVozMelodica(audioCtx, requestedTrackId, instrumentBus));
    synthGuitarAmpNodes = [organShaper, organCab, organDriveTrim]; // limpieza en onended
  } else {
    filterChainOut.connect(salidaDeVozMelodica(audioCtx, requestedTrackId, instrumentBus));
  }

  // KEY-CLICK del Hammond: el "clic" percusivo de tecla al pulsar (el transitorio de los
  // drawbars conectando). Golpe MUY corto de ruido brillante en el ataque, en paralelo a
  // la voz (su propio envelope, va directo al bus → no lo aplasta la ADSR del órgano).
  // Solo organ. Opt-out: window.ORGAN_KEYCLICK=false; intensidad: window.ORGAN_KEYCLICK_GAIN.
  if (String(effectivePreset).toLowerCase() === "organ" && window.instrumentBus) {
    const keyClickGain = Number.isFinite(Number(window.ORGAN_KEYCLICK_GAIN)) ? Number(window.ORGAN_KEYCLICK_GAIN) : 0.12;
    if (keyClickGain > 0) {
      // Ruido blanco cacheado (no recrear un buffer idéntico por nota: era churn de
      // GC en el camino caliente del órgano). Solo suenan los ~20 ms del stop().
      const clickBuf = typeof getCachedNoiseBuffer === "function"
        ? getCachedNoiseBuffer(audioCtx, "white")
        : null;
      if (clickBuf) {
      const clickSrc = audioCtx.createBufferSource();
      clickSrc.buffer = clickBuf;
      const clickHp = audioCtx.createBiquadFilter();
      clickHp.type = "highpass";
      clickHp.frequency.value = 1500; // brillante = "clic" de tecla, no "thud"
      const clickGainNode = audioCtx.createGain();
      // El clic va DIRECTO al instrumentBus (salta la ganancia de pista). Si no escala
      // con trackVolume, en un órgano mezclado bajo (p.ej. fondo de blues) el clic queda
      // tan alto o más que la propia nota → percusivo/desproporcionado. Lo escalamos por
      // trackVolume para que SIEMPRE quede proporcional a la voz del órgano.
      clickGainNode.gain.setValueAtTime(keyClickGain * Math.max(0.45, velocity) * sueloDeVolumen(trackVolume), time);
      clickGainNode.gain.exponentialRampToValueAtTime(0.0001, time + 0.012); // decaimiento rapidísimo
      clickSrc.connect(clickHp); clickHp.connect(clickGainNode); clickGainNode.connect(window.instrumentBus);
      clickSrc.start(time);
      clickSrc.stop(time + 0.02);
      clickSrc.onended = () => {
        try { clickSrc.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { clickHp.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
        try { clickGainNode.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      };
      nodosAuxiliaresVoz.push(clickSrc, clickHp, clickGainNode);
      }
    }
  }

  const off = time + Math.max(0.06, synthDuration);
  // LIBERACIÓN ÚNICA E IDEMPOTENTE de la voz (mismo patrón que releaseSampleVoice, que
  // se parcheó por esto mismo): el decremento del pool y el barrido de TODO el grafo de
  // la voz (cadena principal + auxiliares) viven en una sola función. Se dispara por
  // osc1.onended Y por un safety-timer — con el ctx suspendido/throttled (pantalla
  // apagada, pestaña en background) onended puede no llegar NUNCA y antes eso dejaba el
  // contador atascado ("BLOCKED voice-pool" → mudo progresivo) y la cadena colgada del bus.
  let vozSynthLiberada = false;
  let idLiberacionDeSeguridad = 0;
  const liberarVozSynth = () => {
    if (vozSynthLiberada) return;
    vozSynthLiberada = true;
    if (idLiberacionDeSeguridad) window.cancelarLiberacionVoz?.(idLiberacionDeSeguridad);   // ya no la necesita el segador
    activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
    const desconectaNodo = (nodo) => { if (nodo) { try { nodo.disconnect(); } catch { /* noop */ } } };
    if (soltarLfoDeTempo) { try { soltarLfoDeTempo(); } catch (e) { void e; } soltarLfoDeTempo = null; }
    [osc1, osc2, lfoOsc, lfoDepth, filter, ladderStage, gain, pan1, pan2].forEach(desconectaNodo);
    synthGuitarAmpNodes.forEach(desconectaNodo);
    extraSynthNodes.forEach(desconectaNodo);
    // Órgano aditivo: desconectar drawbars + suma + pan (cada drawbar osc también se
    // limpia en su propio onended, pero esto garantiza que ningún nodo quede colgado).
    organDrawbarNodes.forEach(desconectaNodo);
    nodosAuxiliaresVoz.forEach(desconectaNodo);
  };
  try {
    if (vozWorklet) {
      vozWorklet.alTerminar(liberarVozSynth);   // el procesador avisa al pasar `off` (el onended de la voz nativa)
    } else {
    osc1.start(time);
    osc2.start(time);
    if (!window.__VOZ_ECONOMICA) lfoOsc.start(time);
    osc1.stop(off);
    osc2.stop(off);
    if (!window.__VOZ_ECONOMICA) lfoOsc.stop(off);
    }
  } catch (startErr) {
    liberarVozSynth();
    if (window.__traceVoices) {
      window.__voiceTrace = window.__voiceTrace || [];
      if (window.__voiceTrace.length < 240) window.__voiceTrace.push({ ruta: 'ABORT', reason: 'synth-start-failed', track: requestedTrackId, preset: effectivePreset, error: String(startErr && startErr.message || startErr) });
    }
    return;
  }
  if (osc1) osc1.onended = liberarVozSynth;
  // Safety-timer: garantiza la liberación aunque onended no llegue (reloj de audio parado). Margen de 3 s tras el fin
  // teórico; tope 45 s. Por el segador compartido (se cancela al liberar), no un setTimeout por nota que nadie cancelaba.
  if (!esRenderOffline(audioCtx)) {
    idLiberacionDeSeguridad = window.programarLiberacionVoz(liberarVozSynth, Math.min(45000, Math.max(250, (off - audioCtx.currentTime) * 1000 + 3000)));
  }
  instrumentPlaybackStats.synthHits += 1;
  instrumentPlaybackStats.lastBank = activeRealBank;
  instrumentPlaybackStats.lastPreset = effectivePreset;
  instrumentPlaybackStats.lastAt = performance.now();
  if (DEBUG_PERF_LOGGING && requestedTrackId) {
    const nowPerf = performance.now();
    const lastLogAt = triggerInstrumentOneShotAt._lastSynthDiagAt || 0;
    if (nowPerf - lastLogAt > 250) {
      triggerInstrumentOneShotAt._lastSynthDiagAt = nowPerf;
      perfLog(
        "SynthDiag",
        `track=${requestedTrackId} preset=${effectivePreset} peak=${safePeak.toFixed(3)} vel=${synthVelocity.toFixed(3)} trackVol=${trackVolume.toFixed(3)} instVol=${Number(state.instrumentVol || 0).toFixed(3)}`
      );
    }
  }
  }

  function triggerInstrumentOneShotAt(midi, time, duration = 0.2, velocity = 1, options = {}) {
    // Tiempo NUNCA negativo: humanización/groove/agógica empujan notas unos ms ANTES
    // del beat — en el ctx vivo el tiempo absoluto siempre es > 0 y no pasa nada, pero
    // en los trozos OFFLINE de la radio (que arrancan en 0) la nota del primer step
    // salía con t<0 y setValueAtTime LANZA → esa voz se perdía en silencio.
    time = Math.max(0, Number(time) || 0);
    // PISTA CALLADA A PROPÓSITO = NO SE TOCA LA NOTA (2026-07-30).
    //
    // Va aquí arriba, antes de reservar voz, y no abajo junto al cálculo de trackVolume, por
    // dos razones. La contable: en el punto donde se sanea el volumen ya se ha hecho
    // activeInstrumentVoiceCount++, así que salir allí filtraría el contador. Y la de fondo:
    // poner el pico a cero no basta — las envolventes tienen guardas anti-exponentialRamp(0)
    // que devolverían la voz a 0,3 y 0,2, o sea que un silencio pedido volvería a sonar por la
    // puerta de atrás. La única forma limpia de callar una pista es no crear la voz.
    //
    // Solo el cero EXACTO: un volumen bajo sigue sonando bajo, con su suelo (sueloDeVolumen).
    // DEFAULT ON (2026-07-31, censo de pausas S6): con sueloDeVolumen devolviendo 0, una nota
    // de sample con el fader a cero llegaba a exponentialRampToValueAtTime(0) — que LANZA — con
    // la voz ya contada en el pool (la clase de fuga "anti-fuga del pool" de siempre, por otra
    // puerta). No crear la voz es a la vez el silencio correcto y el cierre de esa fuga.
    // Revertir: SILENCIO_REAL_EN_CERO (inlineado el 2026-10-16: siempre activo) = false.
    const volumenDeLaPista = Number(options.trackVolume);
    if (Number.isFinite(volumenDeLaPista) && volumenDeLaPista <= 0) {
      // TRAZEO POR NOTA: el silencio también tiene autores — la sonda cuenta las notas calladas.
      if (window.TrazaNota && window.TrazaNota.activa === true) {
        window.TrazaNota.registrar({ ruta: "CALLADA", motivo: "fader-a-cero", pista: String(options.trackId || "") });
      }
      return;
    }
    // EL HUECO ANTES DEL DROP de goa (pieza-del-drop): el bajo calla y la música casi.
    const factorDelHueco = window.PiezaDelDrop?.factorDelHueco ? window.PiezaDelDrop.factorDelHueco(options.trackId) : 1;
    if (factorDelHueco <= 0) return;
    velocity *= factorDelHueco;
    // Limitador de voces para evitar saturación
    const poolTrackId = String(options.trackId || '').trim().toLowerCase();
    const requestedInstrumentId = String(options.instrumentId || "").trim();
    const requestedTrackId = poolTrackId;
    const isPriorityLeadVoice = /(lead|solo|melody)/.test(poolTrackId);
    const isSupportPadVoice = /(pad|string|choir|chord|keys)/.test(poolTrackId);
    // Eco dub de sueño: decide aquí, con el tiempo de la nota, si esta frase se va en ecos.
    window.EcoDubDeSueno?.alNotaMelodica(audioCtx, poolTrackId, time, duration);
    // CAP DE ADMISIÓN EN ULTRALITE (el "siguiente paso" del presupuesto móvil,
    // 2026-07-08 "dos notas y se atasca"): en móvil real el bonus de overflow
    // (+12 lead / +4 resto) dejaba crecer la polifonía muy por encima del cap
    // del tuner (10 → hasta 22 voces) y el hilo de audio no llega. En ULTRALITE
    // el overflow casi desaparece: lead +2 (nunca lo dejamos mudo), resto +0 —
    // los pads/arps ceden el sitio ANTES de saturar. Knob:
    // ULTRALITE_VOICE_OVERFLOW (bonus del lead; 0..12).
    const esUltralite = window.AUDIO_ENGINE_ULTRALITE === true;
    const ultraliteLeadBonus = Number.isFinite(Number(window.ULTRALITE_VOICE_OVERFLOW))
      ? Math.max(0, Math.min(12, Number(window.ULTRALITE_VOICE_OVERFLOW))) : 2;
    // MODO MÓVIL HONESTO (F2): robo agresivo = misma política de overflow que ULTRALITE
    // (lead +2 para no enmudecerlo nunca, resto +0 → pads/arps ceden el sitio ANTES de
    // saturar). Sin esto el margen normal (+12 lead / +4 resto) dejaba crecer la polifonía
    // muy por encima del cap de 4 y el hilo de audio del teléfono no llega.
    // + __NGM_REAL_MOBILE: en teléfono real (disfrazado como desktop) el margen normal (+12 lead/+4)
    // dejaba crecer la polifonía hasta 32 voces — el hilo de audio del móvil no llega.
    const usaOverflowReducido = esUltralite || window.HONEST_MOBILE_MODE === true || window.__NGM_REAL_MOBILE === true;
    const voiceOverflowLimit = usaOverflowReducido
      ? runtimeMaxInstrumentVoices + (isPriorityLeadVoice ? ultraliteLeadBonus : 0)
      : runtimeMaxInstrumentVoices + (isPriorityLeadVoice ? 12 : (isSupportPadVoice ? 0 : 4));
    // EL POOL NO GOBIERNA UN RENDER OFFLINE (ver esRenderOffline): las notas del trozo se
    // programan todas de golpe y ninguna ha soltado su voz todavía, así que el contador se
    // dispara y a partir de cierto punto las notas se descartaban sin llegar a existir.
    const renderOffline = esRenderOffline(audioCtx);
    const vocesSonando = activeInstrumentVoiceCount - (window.VocesEnCola ? window.VocesEnCola.pendientes(audioCtx) : 0);   // lo en cola no cuenta para el tope
    if (!renderOffline && vocesSonando >= runtimeMaxInstrumentVoices) {
      // Solo bloquear si realmente estamos saturados, permitir overflow temporal
      if (vocesSonando > voiceOverflowLimit) {
        if (window.TrazaNota && window.TrazaNota.activa === true) {
          window.TrazaNota.registrar({ ruta: "BLOQUEADA", motivo: "pool-de-voces", pista: poolTrackId });
        }
        if (typeof window.traceRadioSalida === 'function') window.traceRadioSalida(poolTrackId, 'voice-pool');
        if (window.__traceVoices) {
          window.__voiceTrace = window.__voiceTrace || [];
          if (window.__voiceTrace.length < 240) {
            window.__voiceTrace.push({
              ruta: 'BLOCKED',
              reason: 'voice-pool',
              track: poolTrackId,
              active: activeInstrumentVoiceCount,
              max: runtimeMaxInstrumentVoices,
            });
          }
        }
        return;
      }
    }
    if (!renderOffline) { activeInstrumentVoiceCount++; window.VocesEnCola?.anotar(time); }
    // VALIDACIÓN A LA ENTRADA (anti-fuga del pool): un midi/duration/time no finito
    // producía NaN que LANZABA en setValueAtTime/exponentialRamp ANTES del guard de
    // tiempos de más abajo → el contador quedaba incrementado PARA SIEMPRE (sin
    // try/finally) → el pool se agotaba ("BLOCKED voice-pool") y los leads enmudecían
    // progresivamente. La ruta synth sí validaba; la de sample no.
    if (!Number.isFinite(Number(midi)) || !Number.isFinite(Number(time))
        || !Number.isFinite(Number(duration)) || !Number.isFinite(Number(velocity))) {
      activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
      return;
    }
    const stable = Boolean(options.stable);
    // TRAZEO POR NOTA (src/debug/traza-ganancia-nota.js): si la sonda está activa, esta nota
    // registrará todos sus multiplicadores. Los que se aplican en ESTA función antes de elegir
    // ruta (emoción, sueño, espacio de ingravidez) se apuntan aquí, y las rutas sample/synth
    // los funden con los suyos al registrar. Null cuando la sonda duerme = coste cero.
    const factoresDeEntrada = (window.TrazaNota && window.TrazaNota.activa === true) ? {} : null;
    // DINÁMICA EMOCIONAL: la emoción de la canción (emotion-engine) escala la velocity
    // de las voces MELÓDICAS — furia/agresividad más fuerte, amor/tristeza/serenidad más
    // suave. Excluye bass/sub/percusión (van por su ruta y deben mantener su balance).
    // Es lo que hace que la canción "sienta" algo además de la escala.
    {
      const trackIdEmocion = String(options.trackId || "").toLowerCase();
      if (window.EmotionEngine && typeof window.EmotionEngine.getEmotionDynamics === "function"
          && !/(bass|sub|808|kick|snare|hat|drum|perc|clap)/.test(trackIdEmocion)) {
        const emoDyn = window.EmotionEngine.getEmotionDynamics();
        if (emoDyn !== 1) velocity = Math.max(0.05, Math.min(1.2, (Number(velocity) || 1) * emoDyn));
        if (factoresDeEntrada && emoDyn !== 1) factoresDeEntrada["emoción.dinámica"] = emoDyn;
        // ARTICULACIÓN emocional (fase 2): legato (notas que respiran, ligadas) vs
        // staccato (cortas, secas, agresivas). articulation 0..1 → gate 1.25..0.45.
        // Es lo que hace que la furia "muerda" y el amor/tristeza "respire".
        const emoArt = window.EmotionEngine.getEmotionArticulation
          ? window.EmotionEngine.getEmotionArticulation() : null;
        if (emoArt !== null && Number.isFinite(Number(emoArt))) {
          let gateMul = 1.25 - Math.max(0, Math.min(1, Number(emoArt))) * 0.8;
          // LAS FAMILIAS QUE SOSTIENEN NO SE PICAN IGUAL (2026-08-18, oido: "en balkan el
          // clarinete y el acordeon suenan a notas cortas; no deberia ser mas constante?").
          //
          // Este multiplicador no miraba QUE instrumento toca, y ahi esta el fallo de fondo:
          // "furia" se tradujo a "picado" para todo el mundo. Un saz o un pizzicato picados
          // en furia son correctos —la cuerda pulsada MUERE sola— pero un clarinete, una
          // trompeta o un acordeon suenan mientras se sopla o se estira el fuelle: picarlos
          // al 0,53 contradice su fisica, no su emocion. Una fanfarria balcanica es furiosa
          // y sostiene; las dos cosas a la vez.
          //
          // Medido en balkan (que usa modos hungaro/frigio/menor armonico y por eso cae en
          // furia 0,85 / agresividad 0,90 → gate 0,53-0,57, casi la mitad): con el motor de
          // emocion apagado el lead pasa de 0,82 a 1,25 pasos de mediana, +52 %. O sea que
          // el acortador pesaba, y pesaba sobre un clarinete.
          //
          // No se anula la expresion: a las familias que sostienen se les pone SUELO 0,85,
          // asi que la furia sigue acortando (y el legato de tristeza sigue alargando por
          // encima de 1), pero no las convierte en staccato. Las pulsadas y percusivas
          // conservan el rango entero.
          if (gateMul < 0.85) {
            const quienToca = (String(options.instrumentId || "") + " " + trackIdEmocion).toLowerCase();
            const familiaQueSostiene = /(clarinet|flute|flauta|sax|oboe|bassoon|trumpet|trombone|horn|tuba|brass|winds|ney|bansuri|duduk|gaita|bagpipe|accordion|acordeon|organ|violin|viola|cello|string|harmonium)/.test(quienToca);
            if (familiaQueSostiene) gateMul = Math.max(0.85, gateMul);
          }
          // …NI EL COLCHÓN QUE LA CARA DECLARA TENIDO (2026-12-05, balada-que-crece con la cuerda sola en la intro): con
          // la puerta al 0,85 el acorde de dos compases se apagaba a los cuatro segundos y dejaba uno de silencio antes del
          // siguiente. La emoción puede alargarlo, no recortarlo.
          if (options.colchonTenido === true) gateMul = Math.max(1, gateMul);
          duration = Math.max(0.05, (Number(duration) || 0.2) * gateMul);
        }
      }
    }
    // MODO SUEÑO: nada de pitidos ni melodías altas. Aunque el filtro cierre el
    // brillo, una flauta/piano/arpa en registro alto sigue molestando para dormir.
    // Plegamos las voces melódicas a una zona media-baja y bajamos su nivel antes
    // de resolver banco/sample.
    const esModoSueno = typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode();
    const sleepMelodicTrack = /(lead|solo|melody|flute|arp|keys|piano|instrument)/.test(requestedTrackId);
    if (esModoSueno && sleepMelodicTrack) {
      while (midi > 64) midi -= 12;
      if (/flute|piano|fm-piano|harp/.test(String(requestedInstrumentId).toLowerCase())) {
        while (midi > 60) midi -= 12;
      }
      velocity *= 0.72;
      duration *= 1.18;
      if (factoresDeEntrada) factoresDeEntrada["sueño.velocity"] = 0.72;
    }

    // Afinación microtonal por maqam (Fase B): cents a sumar al detune de la voz.
    // Es 0 para todo género sin maqam declarado → el 12-TET queda intacto.
    // Se afina con el género de QUIEN CANTA en la pista (reparto de papeles, 2026-10-06): el oud del
    // alma árabe sobre techno llevaba el 12-TET del techno y el hijaz no sonaba a hijaz.
    const generoDeAfinacion = (window.RepartoDePapeles && typeof window.RepartoDePapeles.generoDeAfinacionDe === "function"
      && window.RepartoDePapeles.generoDeAfinacionDe(requestedTrackId)) || state.autoComposerGenre;
    const maqamCents = (typeof getMaqamCentsOffset === "function")
      ? getMaqamCentsOffset(midi, window.KeyModulation.tonicaViva(0), generoDeAfinacion) + (window.TocarEncima?.centsDeAfinacion?.() || 0)   // tocar encima: la banda afina con el tema
      : 0;
    // Los GESTOS de intérprete (colina, cut, meend, resbalón, arco orquestal, scoop…) van con el género de quien canta
    // en la pista; nivel, mezcla y producción siguen con generoActual. Ver RepartoDePapeles.generoDelInterpreteEn.
    const generoDelInterprete = window.RepartoDePapeles?.generoDelInterpreteEn?.(requestedTrackId, state.autoComposerGenre)
      || String(state.autoComposerGenre || "").toLowerCase();
    const articulation = String(options.articulation || "normal");
    if (window.__traceVoices && /(lead|solo|melody)/.test(requestedTrackId)) {
      window.__voiceTrace = window.__voiceTrace || [];
      if (window.__voiceTrace.length < 240) {
        window.__voiceTrace.push({
          ruta: 'ENTER',
          track: requestedTrackId,
          instrument: requestedInstrumentId,
          active: activeInstrumentVoiceCount,
        });
      }
    }
    let trackPan = clamp(Number(options.trackPan) || 0, -1, 1);
    // EL CERO EXPLÍCITO SOBREVIVE (2026-07-30). Oído del usuario: "hay pistas hundidas que
    // apenas se oyen, es recurrente en muchos géneros". El `|| 1` de aquí convertía un
    // trackVolume de 0 —el que pone la orquestación por sección para callar un rol— en 1, o
    // sea VOLUMEN PLENO. El `?? 1` de al lado ya cubre el caso que se quería cubrir (que no
    // venga el dato); el `|| 1` solo destruía el único valor que la mezcla necesita poder
    // decir. Ahora el 0 llega como 0 y lo que no es número cae al 1 de siempre.
    const volumenPedido = Number(options.trackVolume ?? 1);
    let trackVolume = clamp(Number.isFinite(volumenPedido) ? volumenPedido : 1, 0, 1);
    let trackFilter = Number.isFinite(Number(options.trackFilter))
      ? Math.max(120, Math.min(12000, Number(options.trackFilter)))
      : null;
    if (esModoSueno && sleepMelodicTrack) {
      trackVolume = clamp(trackVolume * 0.68, 0, 1);
      trackFilter = Math.min(trackFilter != null ? trackFilter : 8000, 1100);
      if (factoresDeEntrada) factoresDeEntrada["sueño.fader"] = 0.68;
    }
    // ESPACIALIZACIÓN PSICOACÚSTICA de ingravidez (space-motion.js): el lead orbita el
    // estéreo y "respira" en distancia POR NOTA (pan amplio + brillo/nivel por
    // profundidad) → melodías que juegan con las distancias sin perder el carácter
    // flotante. Solo el lead/melódico de ingravidez. Flag: window.INGRAVIDEZ_SPACE.
    const generoActual = String((typeof state !== "undefined" && state && state.autoComposerGenre) || "").toLowerCase();
    const trackEspacial = String(options.trackId || "").toLowerCase();
    if (generoActual === "ingravidez"
        && /(lead|instrument|arp|melody|flute|guitar_lead)/.test(trackEspacial)
        && typeof window.getIngravidezNoteSpace === "function") {
      const espacio = window.getIngravidezNoteSpace(options.trackId);
      trackPan = clamp(trackPan * 0.3 + espacio.pan, -1, 1); // el orbital domina sobre el rol
      trackVolume = clamp(trackVolume * espacio.levelMul, 0, 1);
      if (factoresDeEntrada) factoresDeEntrada["ingravidez.espacio"] = espacio.levelMul;
      // Brillo por profundidad: oscurece la nota lejana. Si no hay cap, parte de 8 kHz.
      const baseFilter = (trackFilter != null) ? trackFilter : 8000;
      // Suelo 800→500: en la niebla la melodía puede quedar genuinamente velada (lejos),
      // no solo "un poco oscura". El nivel apenas baja (ver space-motion) → lejos, no bajo.
      // SUEÑO: techo de brillo ~2.4 kHz (oído 2026-07-10 "demasiado vivos") — la voz
      // nunca se acerca lo bastante para brillar. Knob: SUENO_BRIGHT_CAP_HZ.
      // LA ENTRADA (2026-10-25, «más luminoso y cálido en la fase 1»): el techo arranca en 1700 y baja al 950 de
      // dormir en los primeros 15 minutos (RelojDeSueno.entrada).
      const entradaDeSueno = window.RelojDeSueno ? window.RelojDeSueno.entrada() : 0;
      const techoBrillo = (typeof window.isIngravidezSleepMode === 'function' && window.isIngravidezSleepMode())
        ? (Number(window.SUENO_BRIGHT_CAP_HZ) || Math.round(950 + 750 * entradaDeSueno)) : 12000;   // 1700→950: dormir = apagado, sin flauta/piano punzantes
      trackFilter = Math.max(500, Math.min(techoBrillo, baseFilter * espacio.brightnessMul));
    }
    let selectedPreset = String(state.instrumentPreset || "lead");
    let selectedBank = normalizeRealSamplerBankKey(state.instrumentSamplerBank || "none");
    // El slot state.instrumentSamplerBank se escribe al SELECCIONAR el banco (varios
    // escritores), pero el MAPA global solo se intercambia cuando la carga TERMINA
    // (sampler-bank-loading estampa __instrumentSampleMapBank). En esa ventana el mapa
    // aún es del banco ANTERIOR → sin este guard sonaban zonas de violín etiquetadas
    // "accordion-real" a −20 st (medido en balkan con quienSono). Si el sello no
    // coincide, el banco NO está cargado de verdad: valen la caché multi-banco o el
    // synth+precarga; el mapa global rancio, no.
    const loadedBankSlot = normalizeRealSamplerBankKey(state.instrumentSamplerBank || "none");
    const mapaGlobalCoincide = window.__instrumentSampleMapBank === undefined
      || normalizeRealSamplerBankKey(window.__instrumentSampleMapBank) === loadedBankSlot;
    const loadedBank = mapaGlobalCoincide ? loadedBankSlot : "none";
    if (requestedInstrumentId) {
      const resolucionBanco = resolverBancoYPresetSolicitado({
        requestedInstrumentId, requestedTrackId, loadedBank, articulation,
        selectedPreset, selectedBank,
      });
      if (resolucionBanco.abortar) {
        activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
        return;
      }
      selectedPreset = resolucionBanco.selectedPreset;
      selectedBank = resolucionBanco.selectedBank;
    }
    // DEBUG: Desactivado para mejorar rendimiento
    // if (!triggerInstrumentOneShotAt._lastDebugLog || (performance.now() - triggerInstrumentOneShotAt._lastDebugLog) > 3000) {
    //   console.log(`[Instrument Debug] requested="${requestedInstrumentId}" → selectedPreset="${selectedPreset}" selectedBank="${selectedBank}" loadedBank="${loadedBank}" hasSamples=${Boolean(instrumentSampleBuffer)}`);
    //   triggerInstrumentOneShotAt._lastDebugLog = performance.now();
    // }
    // Articulaciones: gateMul aumentado para evitar notas demasiado cortas
    let articulationCfg = articulation === "palm-mute"
      ? { attackMul: 0.85, gateMul: 0.72, sustainMul: 0.55, cutoffMul: 0.64, velocityMul: 0.94 }
      : (articulation === "chank"
        // CHANK (2026-09-15): la mano derecha del funk/soul — la del disco y la del soul de Memphis. No es el
        // skank del reggae (que es un acorde corto EN el contratiempo): aquí la mano no para de
        // rasguear semicorcheas y la izquierda apaga casi todas, así que lo que suena es un
        // chasquido con altura. Más corto y más seco que el skank (gate 0.52 contra 0.78), con
        // el filtro algo por encima para que conserve el brillo de las cuerdas al aire —el
        // palm-mute cierra a 0.64 y eso es otra cosa, el sonido apagado del rock.
        ? { attackMul: 0.6, gateMul: 0.52, sustainMul: 0.4, cutoffMul: 1.02, velocityMul: 1.0 }
        : (articulation === "skank"
          ? { attackMul: 0.72, gateMul: 0.78, sustainMul: 0.55, cutoffMul: 0.88, velocityMul: 1.02 }
        : (articulation === "accent"
          ? { attackMul: 0.68, gateMul: 0.92, sustainMul: 0.8, cutoffMul: 1.12, velocityMul: 1.08 }
          : (articulation === "breathy"
            ? { attackMul: 2.4, gateMul: 1.22, sustainMul: 1.12, cutoffMul: 0.9, velocityMul: 0.95 }
            : (articulation === "legato"
              ? { attackMul: 1.4, gateMul: 1.18, sustainMul: 1.06, cutoffMul: 1.0, velocityMul: 0.98 }
              : (articulation === "expressive"
                ? { attackMul: 0.95, gateMul: 1.06, sustainMul: 0.98, cutoffMul: 1.06, velocityMul: 1.0 }
                : { attackMul: 1, gateMul: 1, sustainMul: 1, cutoffMul: 1, velocityMul: 1 }))))));
    // V3 ARTICULACIONES ORQUESTALES (2026-07-10): el violín/cello de los géneros
    // orquestales elige el GESTO por contexto musical — nota corta = spiccato
    // (el rebote del arco; en intro/break del clásico, pizzicato), nota larga en
    // fase de tensión = trémolo. Salvaguarda anti-abort: SOLO si el banco de
    // articulación ya está en la caché (si no, sigue el arco normal — nunca
    // real-bank-pending). Knob: window.ORCH_ARTICULATIONS = false.
    // fase 2: SWELL de trompa en la tensión — el crescendo grabado ES el gesto.
    if (window.ORCH_ARTICULATIONS !== false
        && selectedBank === "french-horn"
        && /^(classical|orchestral|cinematic)$/.test(generoDelInterprete)
        && (Number(duration) || 0) >= 1.2
        && /(build|bridge|tension)/.test(String(state.autoComposerMacroPhase || "").toLowerCase())
        && AzarDeAudio.tirar() < 0.55
        && typeof getCachedBankSampleMap === "function") {
      const mapaSwell = getCachedBankSampleMap("french-horn-swell");
      if (mapaSwell && mapaSwell.length) selectedBank = "french-horn-swell";
    }
    // UN SOLO VIOLÍN (2026-09-16): el segundo banco de solista solo aportaba una pista que cambiaba de instrumento a media
    // frase, y el de U Iowa ya no entra en swell (160 ms, 44 notas, tres capas). La historia está en git.
    // GESTO DE ARCO (spic/pizz/trém/sord/trino) en violín y chelo orquestales: lo decide la voz
    // principal y las de sección lo heredan (gesto-de-arco-orquestal.js).
    if (window.GestoDeArcoOrquestal) {
      const arco = window.GestoDeArcoOrquestal.decidir({ bancoBase: selectedBank, genero: generoDelInterprete, duracion: duration,
        articulacion: articulation, midi, esVozDeSeccion: options._sectionVoice === true, gestoHeredado: options.__gestoDeArco });
      // Copia, no mutación: el llamador puede reutilizar su objeto de opciones en la nota siguiente.
      if (arco.aplica && !options._sectionVoice) options = Object.assign({}, options, { __gestoDeArco: arco.gesto || "" });
      if (arco.gesto && typeof getCachedBankSampleMap === "function") {
        const mapaGesto = getCachedBankSampleMap(arco.gesto);
        if (mapaGesto && mapaGesto.length) selectedBank = arco.gesto;
      }
    }
    // BAJO KARORYFER BLACK AND BLUE (2026-08-23, el plan del bajista: "fingerstyle vs
    // púa no existe como concepto; ghost notes son la misma muestra a 50 ms"). Si el
    // banco pedido es bass-electric (Growlybass, una sola dinámica) y los hermanos
    // están cacheados: DEDOS (3 capas) por defecto, PÚA en los géneros donde la púa ES
    // el sonido, y en las dead notes el GHOST grabado de verdad (el pulgar apagando la
    // cuerda) en vez del thump sintético. Solo si está cacheado: nunca real-bank-pending.
    // Knobs: KARORYFER_BASSES (inlineado el 2026-10-16: siempre activo) = false; window.BASS_PICK_GENRES (regex string).
    if ((selectedBank === "bass-electric")
        && typeof getCachedBankSampleMap === "function") {
      // En fusión, material de la BASE de la cara, como su kit (10-29: electro-funk, base funk, iba sin staccato).
      const generoBajo = String((window.MaterialDeLaBase?.generoDelKit?.(state.autoComposerGenre)) || state.autoComposerGenre || "").toLowerCase();
      // SKA FUERA DE LA PÚA (2026-08-31, oído: "el bajo suena raro en ska"). Estaba en la
      // lista junto a punk y metal, y ahí la púa ES el sonido. Pero el bajo del ska
      // jamaicano, del two-tone y del rocksteady se toca con los DEDOS: redondo, con
      // cuerpo y mucho salto — la púa le da un ataque duro y brillante que lo saca del
      // género. El único que sí la pide es la cara `ska-punk`, así que la excepción va por
      // CARA en vez de por género: es la diferencia real, no una preferencia.
      const regexPua = (typeof window.BASS_PICK_GENRES === "string" && window.BASS_PICK_GENRES)
        ? new RegExp(window.BASS_PICK_GENRES) : /^(punk|metal|hardrock|grunge|indie|stoner|emo|poppunk)$/;
      const caraDelBajo = String((typeof window.getActiveSongRecipe === "function"
        ? (window.getActiveSongRecipe() || {}).name : "") || "").toLowerCase();
      const puaPorCara = /^(ska-punk)$/.test(caraDelBajo);
      // STACCATO GRABADO (2026-09-03, inventario: bass-stac-kar era el único banco del
      // catálogo sin NINGÚN selector — 14 muestras en disco que nunca sonaron). Una nota
      // corta de dedos cortada por la envolvente no es lo mismo que la muestra apagada con
      // la mano: la cola muerta es lo que da el rebote al bajo de ska, funk o salsa. Solo
      // en los géneros donde ese golpe seco ES el idioma y solo para notas escritas cortas
      // (o con articulación staccato explícita); el resto sigue con dedos/púa. Knobs:
      // window.BASS_STACCATO_GENRES (regex string), window.BASS_STACCATO_MAX_S (0.17).
      const regexStaccato = (typeof window.BASS_STACCATO_GENRES === "string" && window.BASS_STACCATO_GENRES)
        ? new RegExp(window.BASS_STACCATO_GENRES)
        : /^(ska|funk|funkrock|soul|salsa|latin|disco|afrobeats|reggaeton)$/;
      const topeStaccatoSeg = Number.isFinite(Number(window.BASS_STACCATO_MAX_S)) ? Number(window.BASS_STACCATO_MAX_S) : 0.17;
      const duracionBajoSeg = Math.max(0, Number(duration) || 0);
      const pideStaccato = options.deadNote !== true && !puaPorCara && !regexPua.test(generoBajo)
        && (articulation === "staccato" || (duracionBajoSeg > 0 && duracionBajoSeg < topeStaccatoSeg))
        && regexStaccato.test(generoBajo);
      const bancoBajo = options.deadNote === true
        ? "bass-ghost-kar"
        : (pideStaccato ? "bass-stac-kar"
          : ((regexPua.test(generoBajo) || puaPorCara) ? "bass-pick-kar" : "bass-finger-kar"));
      const mapaBajo = getCachedBankSampleMap(bancoBajo);
      // PRECARGA PEREZOSA DE LAS ARTICULACIONES (2026-09-16): ya no se precargan con el género entero (108 MB
      // que casi ninguna canción de house tocaba), así que se piden la primera vez que el bajo eléctrico
      // SUENA. Mientras cargan, la nota sale del banco padre como siempre. Una sola petición por sesión.
      if (!(mapaBajo && mapaBajo.length) && !window.__articulacionesDelBajoPedidas
          && typeof window.preloadInstrumentBanks === "function") {
        window.__articulacionesDelBajoPedidas = true;
        try {
          const peticion = window.preloadInstrumentBanks(["bass-finger-kar", "bass-pick-kar", "bass-ghost-kar", "bass-stac-kar"]);
          if (peticion && typeof peticion.catch === "function") peticion.catch(() => { window.__articulacionesDelBajoPedidas = false; });
        } catch (error) { window.__articulacionesDelBajoPedidas = false; }
      }
      if (mapaBajo && mapaBajo.length) selectedBank = bancoBajo;
      else if (options.deadNote === true || pideStaccato) {
        // Ghost o staccato sin cachear: a dedos (nunca real-bank-pending, nunca mudo).
        const mapaDedos = getCachedBankSampleMap("bass-finger-kar");
        if (mapaDedos && mapaDedos.length) selectedBank = "bass-finger-kar";
      }
    }
    // BANCO DEL GUITARRISTA (2026-09-03, "dale al pool"): el modelo de la canción puede
    // cambiar el INSTRUMENTO del solista, no solo el ampli — «dedos» pide la acústica de
    // acero (dedos) en vez de la eléctrica de púa. Solo la voz solista (guitar_lead/lead),
    // solo sobre un banco eléctrico y solo si el banco pedido está cacheado (nunca
    // pending, nunca mudo). El rasgueo sigue en la eléctrica.
    if ((/^guitar-electric$|^guitar-electric-clean$|^guitar-electric-jazz$/.test(String(selectedBank || "")))
        && /^(guitar_lead|lead)$/.test(requestedTrackId)
        && window.GuitarristaDeLaCancion && typeof getCachedBankSampleMap === "function") {
      const modeloBanco = window.GuitarristaDeLaCancion.modelo();
      const bancoDelModelo = modeloBanco && modeloBanco.banco ? String(modeloBanco.banco) : "";
      if (bancoDelModelo && bancoDelModelo !== selectedBank) {
        const mapaModelo = getCachedBankSampleMap(bancoDelModelo);
        if (mapaModelo && mapaModelo.length) selectedBank = bancoDelModelo;
      }
    }
    const activeRealBank = selectedBank;

    // MATRIZ género+banco para el LEAD melódico (#5): si NO se pidió articulación
    // explícita (la mayoría de leads llegan "normal") y suena un banco real melódico,
    // derivamos una expresión idiomática según género e instrumento — cierra el hueco
    // "suena al instrumento correcto pero mal para el género". Conservador: solo combos
    // claros; el resto sigue "normal". Complementa el vibrato de aliento (pitch) con la
    // envolvente (ataque/gate/brillo).
    if (articulation === "normal" && activeRealBank && activeRealBank !== "none"
) {
      const leadGenre = String((typeof state !== 'undefined' && state.autoComposerGenre) || '').toLowerCase();
      const leadBank = String(activeRealBank).toLowerCase();
      const isWindLead = /(ney|nay|flute|recorder|clarinet|sax|oboe|mizmar|zurna|bagpipe|duduk|kawala|kaval|whistle|shakuhachi|panflute|pan-flute)/.test(leadBank); // +shakuhachi/panflute (caza gemelas 08-28: vibrato y brillo sí, articulación no)
      const isBowedOrPadLead = /(violin|cello|viola|pad|darkpad|glass)/.test(leadBank);
      const isPluckedLead = /(oud|qanun|buzuq|saz|dantranh|harp|kalimba)/.test(leadBank);
      const isBrassLead = /(trumpet|cornet|trombone|flugelhorn|fluegelhorn|horn|tuba|brass)/.test(leadBank);
      if ((leadGenre === 'ambient' || leadGenre === 'chillout') && (isBowedOrPadLead || isWindLead)) {
        articulationCfg = { attackMul: 2.4, gateMul: 1.22, sustainMul: 1.12, cutoffMul: 0.9, velocityMul: 0.95 }; // breathy/wet, ataque lento
      } else if (leadGenre === 'arabic' && isWindLead) {
        articulationCfg = { attackMul: 2.4, gateMul: 1.22, sustainMul: 1.12, cutoffMul: 0.9, velocityMul: 0.95 }; // ney breathy
      } else if (leadGenre === 'arabic' && isPluckedLead) {
        articulationCfg = { attackMul: 1.4, gateMul: 1.18, sustainMul: 1.06, cutoffMul: 1.0, velocityMul: 0.98 }; // oud/qanun legato
      } else if (isBrassLead && /(trumpet|cornet|flugelhorn|fluegelhorn|trombone)/.test(leadBank)) {
        // Trompeta/trombón VSCO (samples CC0 BUENOS): MISMO trato expresivo y LIMPIO que el
        // sax — sin "calentar". El calentado de abajo era para el sample U Iowa chillón que
        // ya no usamos; sobre el VSCO bueno solo ensucia. Abierto, brillo natural, velocity
        // plena (idéntico a la rama del sax).
        articulationCfg = { attackMul: 0.95, gateMul: 1.06, sustainMul: 0.98, cutoffMul: 1.06, velocityMul: 1.0 };
      } else if (isBrassLead) {
        // Metales SINTÉTICOS/legacy: las muestras ff salían brillantes/chillonas y en bucle
        // de sostenido sonaban a cuerda. Las CALENTAMOS: cutoff más bajo, ataque menos
        // sintético, notas más conectadas y menos velocity.
        articulationCfg = { attackMul: 0.82, gateMul: 1.05, sustainMul: 0.94, cutoffMul: 1.08, velocityMul: 0.94 };
      } else if ((leadGenre === 'jazz' || leadGenre === 'lofi') && (isWindLead || isPluckedLead)) {
        articulationCfg = { attackMul: 0.95, gateMul: 1.06, sustainMul: 0.98, cutoffMul: 1.06, velocityMul: 1.0 }; // sax/trumpet expresivo
      }
    }
    const bankProfile = REAL_BANK_PLAYBACK_PROFILE[activeRealBank] || null;
    // Nota fuera del rango del banco: PLEGAR por octavas (conserva el contorno de la
    // melodía y la clase de nota) en vez de CLAMP (aplanaba toda frase grave/aguda en
    // la misma nota del borde). Solo bancos MELÓDICOS con ≥1 octava y media de rango;
    // percusión/bajo mantienen el clamp (sus roles mapean a zonas concretas y el bajo
    // debe quedarse lo más grave posible, no saltar de octava).
    const esBancoPercusivo = /(drum|808|darbuka|timpani|bongo|djembe|conga|framedrum|pandeireta|txalaparta|tapa-de-madera|timbales|maracas|cabasa|agogo|cymbal|perc)/
      .test(String(activeRealBank || ""));
    // Un banco de BAJO sí es melódico: toca notas, no zonas de sonido. Se separa de la
    // percusión (07-27, oído: "el bajo suena sin afinar ni melodía"). El generador de bajo
    // trabaja en la ventana 24-47 y el perfil de bass-electric empieza en 36, así que el
    // CLAMP aplanaba TODA la mitad inferior de la línea —24, 26, 31, 33...— en la misma
    // nota del borde: no era desafinación, era la melodía del bajo colapsada en una sola
    // nota repetida. Plegar por octava conserva la clase de nota y el contorno; el bajo
    // suena una octava más arriba de lo escrito, que es infinitamente preferible a un
    // martilleo monótono, y es lo que hace un bajista cuando la nota no le entra en el
    // mástil. Percusión mantiene el clamp: ahí las zonas SON sonidos distintos.
    const esBancoDeBajo = /(bass|sub|contrabass|upright|double-bass)/.test(String(activeRealBank || ""));
    // PERCUSIÓN AFINADA: misma lógica que el bajo (2026-07-30). El timpani está en la lista
    // percusiva de arriba, así que SIEMPRE clampaba; y al ajustar su clamp a las 4 muestras
    // que tiene de verdad (36-54) el resultado fue peor que el problema: toda nota por encima
    // de 54 se aplanaba EN LA MISMA, o sea una línea de timpani convertida en un martilleo
    // monótono — exactamente lo que este archivo documenta como razón para plegar el bajo.
    // Un timpani toca NOTAS, no zonas de sonido: plegar por octavas conserva la clase de nota
    // y el contorno. Umbral de 12 como el bajo (su rango real, 18, no llega a los 19 de los
    // melódicos). Los demás afinados (marimba, vibráfono, xilófono, celesta) no casan con el
    // regex percusivo, así que ya plegaban.
    const esPercusionAfinada = /(timpani|timbales)/.test(String(activeRealBank || ""));
    let targetMidi = Number(window.PercusionDeGenero?.sinChapaConCola?.(midi, options.trackId, activeRealBank, options.martilloEscrito === true) ?? midi) || 60;
    // El martillazo de la mezcla, un poco por encima del resto de la chapa (11-04, «sube el martillo un poco más en la mezcla»).
    velocity = (Number(velocity) || 1) * (Number(window.PercusionDeGenero?.realceDelMartillo?.(targetMidi, options.trackId, activeRealBank)) || 1);
    if (bankProfile) {
      const rangoDelBanco = bankProfile.midiMax - bankProfile.midiMin;
      if ((!esBancoPercusivo || esPercusionAfinada)
          && (rangoDelBanco >= 19 || ((esBancoDeBajo || esPercusionAfinada) && rangoDelBanco >= 12))) {
        while (targetMidi < bankProfile.midiMin) targetMidi += 12;
        while (targetMidi > bankProfile.midiMax) targetMidi -= 12;
      } else {
        targetMidi = Math.max(bankProfile.midiMin, Math.min(bankProfile.midiMax, targetMidi));
      }
    }
    const noteNorm = clamp((targetMidi - 36) / 48, 0, 1);
  
    // NUEVO: Verificar si el banco solicitado está en el caché de instrumentos múltiples
    const cachedBankMap = (activeRealBank !== "none" && typeof getCachedBankSampleMap === "function")
      ? getCachedBankSampleMap(activeRealBank)
      : null;
    const hasCachedBank = cachedBankMap && cachedBankMap.length > 0;
  
    // ÓRGANO POR SYNTH ADITIVO (default). El sample Hammond DESAFINA: sus drawbars dan
    // tonos ambiguos imposibles de afinar al pitch-shiftear → en acordes las notas BATEN
    // ("pesado y sucio"). La solución es síntesis aditiva de drawbars con osciladores sine
    // en frecuencias EXACTAS derivadas de f0 (afinación perfecta) + timbre Hammond real
    // (ver bloque "ÓRGANO ADITIVO" más abajo). Por eso el órgano va por SYNTH por defecto.
    //
    // Decisión default synth vs sample: el SYNTH es DEFAULT porque resuelve las dos quejas
    // (afinación + carácter). El sample queda accesible con el flag INVERSO
    // (knob retirado el 2026-10-17: maduro, inlineado). window.ORGAN_FORCE_SYNTH se
    // mantiene como alias retrocompatible (true = forzar synth aunque haya banco).
    const esOrgano = /organ/.test(((requestedInstrumentId || "") + " " + (requestedTrackId || "")).toLowerCase());
    const organoUsaSample = false; // opt-in inverso: vuelve al sample
    const forceSynthOrgan = esOrgano && !organoUsaSample; // synth = comportamiento por defecto
    if (forceSynthOrgan) selectedPreset = "organ";
    // Usar samples cuando: (1) preset es mic-sample, O (2) hay un banco real seleccionado que coincide con el cargado O ESTÁ CACHEADO
    const hasRealBankLoaded = activeRealBank !== "none" && (activeRealBank === loadedBank || hasCachedBank);
    // FIX 2026-07-05 (cazado con quienSono): si la pista PIDE un banco concreto que ni
    // es el cargado ni está en caché, antes caía al mapa GLOBAL → sonaba el timbre de
    // OTRO banco con la etiqueta del pedido (violin/rhodes/oud sirviendo cello_*). El
    // diseño documentado es: banco no disponible → SYNTH esta nota + precarga perezosa
    // del banco (como el patrón trumpet-stac); en unas notas entra el timbre real.
    const bankPedidoNoDisponible = activeRealBank !== "none"
      && activeRealBank !== loadedBank
      && !hasCachedBank;
    if (bankPedidoNoDisponible && typeof preloadInstrumentBanks === "function") {
      // REINTENTO CON COOLDOWN (07-24, "el bajo cae en sintético cuando no le corresponde, a veces no
      // carga el sample"): antes era ONE-TIME (Set) → un banco lento o que fallara al cargar (típico en
      // móvil) quedaba pedido UNA vez y, si no completaba, el instrumento sonaba SYNTH para SIEMPRE (el
      // upright acústico → 'sub' en jazz/latin = fuera de lugar). preloadInstrumentBanks es idempotente
      // (no re-descarga lo ya cargado/en curso), así que re-pedirlo mientras el banco SIGA sin cachear es
      // seguro y hace que un load lento/fallido acabe entrando. Cooldown 1.5s para no spamear por nota.
      triggerInstrumentOneShotAt._lazyBankPreloadAt = triggerInstrumentOneShotAt._lazyBankPreloadAt || {};
      const ahoraPreload = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      const ultimoIntentoPreload = triggerInstrumentOneShotAt._lazyBankPreloadAt[activeRealBank] || 0;
      if (ahoraPreload - ultimoIntentoPreload > 1500) {
        triggerInstrumentOneShotAt._lazyBankPreloadAt[activeRealBank] = ahoraPreload;
        try { preloadInstrumentBanks([activeRealBank]); } catch (e) { window.RedDeFallos?.avisar(e, 'preloadInstrumentBanks'); }
      }
    }
    const canUseMicSample = !forceSynthOrgan
      && !bankPedidoNoDisponible
      && (selectedPreset === "mic-sample" || hasRealBankLoaded)
      && (instrumentSampleBuffer || hasCachedBank)
      && audioCtx
      && instrumentBus;
    // Una voz que LANZA a medio montar ya contó en el pool: si falla, devuelve su plaza (02-10).
    try {
      if (canUseMicSample) {
        reproducirVozSample({
          midi, time, duration, velocity, options, targetMidi, noteNorm, maqamCents, stable,
          generoActual, generoDelInterprete, requestedTrackId, requestedInstrumentId, articulation, articulationCfg,
          activeRealBank, selectedPreset, selectedBank, bankProfile, hasCachedBank, cachedBankMap,
          loadedBank, isSupportPadVoice, trackPan, trackVolume, trackFilter, factoresDeEntrada,
        });
        return;
      }
      reproducirVozSynth({
        midi, time, duration, velocity, options, targetMidi, noteNorm, maqamCents,
        generoActual, requestedTrackId, requestedInstrumentId, articulation, articulationCfg, activeRealBank,
        selectedPreset, trackPan: clamp(trackPan + ((options._sectionVoice && Number(options._sectionPan)) || 0), -1, 1), trackVolume, trackFilter, factoresDeEntrada,
      });
    } catch (e) {
      if (!renderOffline) activeInstrumentVoiceCount = Math.max(0, activeInstrumentVoiceCount - 1);
      window.RedDeFallos?.avisar(e, 'montar una voz de instrumento');
    }
  }

  // APILADO DE VOZ (apilado-de-voz.js, 2026-08-29): el solista de síntesis dispara además
  // una o dos capas con su desafinación y su octava, para que el sonido tenga masa. Va en
  // un envoltorio y no dentro de la función para que las capas NO puedan volver a apilarse
  // (la bandera `_capaApilada` corta la recursión) y para que el hot path original quede
  // exactamente como estaba cuando no hay apilado que hacer.
  window.triggerInstrumentOneShotAt = function (midi, time, duration, velocity, options) {
    const opciones = options || {};
    // NOTAS COMPARTIDAS (05-10, src/mando/notas-compartidas.js): otro ordenador puede tocar esta pista (el
    // reparto: aquí no suena) o copiarla para otra casa (a distancia). Sin nadie apuntado, no hace nada.
    if (window.NotasCompartidas?.nota(midi, time, duration, velocity, opciones)) return null;
    const resultado = triggerInstrumentOneShotAt(midi, time, duration, velocity, opciones);
    if (opciones._capaApilada || typeof window.capasDeApiladoParaLaVoz !== "function") return resultado;
    let capas = null;
    try {
      capas = window.capasDeApiladoParaLaVoz(opciones.trackId || opciones.track, opciones.instrument || opciones.instrumentId);
    } catch (_e) { return resultado; }
    if (!capas) return resultado;
    for (let i = 0; i < capas.length; i += 1) {
      const capa = capas[i];
      try {
        const notaDeLaCapa = Math.max(0, Math.min(127, Math.round(Number(midi) + (Number(capa.octava) || 0) * 12)));
        // DESFASE DE ATAQUE (4-11 ms): nadie ataca exacto a la vez, y sin esto las capas
        // se suman como un solo golpe más fuerte en vez de como varias voces. Es el mismo
        // criterio que ya usa la sección de cuerda, que llevaba resuelto esto desde antes.
        const desfase = 0.004 + AzarDeAudio.tirar() * 0.007;
        triggerInstrumentOneShotAt(notaDeLaCapa, time + desfase, duration,
          Math.max(0.01, (Number(velocity) || 1) * (Number(capa.nivel) || 0.5)),
          Object.assign({}, opciones, {
            _capaApilada: true,
            // Se reutiliza el canal que el motor YA entiende (_sectionVoice /
            // _sectionDetuneCents / _sectionPan) en vez de inventar otro nombre: esa fue
            // exactamente la causa de que la primera versión solo sumara nivel.
            _sectionVoice: true,
            _sectionDetuneCents: Number(capa.cents) || 0,
            // Cada capa a un lado del escenario: es la otra mitad de la anchura.
            _sectionPan: (i % 2 === 0 ? -1 : 1) * 0.28,
          }));
      } catch (_e) { window.RedDeFallos?.avisar(_e, "una capa que falla no puede llevarse la nota principal"); }
    }
    return resultado;
  };

  // quienSono() y cortesSolistaStats() —los dos lectores de consola de lo que anota este archivo— viven en
  // src/debug/cazador-de-estiradas.js (2026-11-18: solo leen window.__sampleTriggerLog y window.__cortesSolista).

  if (typeof DEBUG_LOGGING !== 'undefined' && DEBUG_LOGGING) console.log('[AutoMig] triggerInstrumentOneShotAt cargado');
})();
