/**
 * ============================================================================
 *  NEON GRID MIXER - Master Chain
 * ============================================================================
 *  Gestión de la cadena de audio master y funciones de mastering.
 *
 *  Responsabilidades:
 *  - Creación y configuración de nodos de la cadena master
 *  - Compresión, limitación y saturación master
 *  - EQ master de 3 bandas
 *  - Mono check
 *  - Soft clipper y ceiling limiter
 * ============================================================================
 */

(function() {
  'use strict';

  // ============================================
  // CONSTANTES DE CURVAS
  // ============================================

  const CURVE_SAMPLES = 1024;

  // ============================================
  // UTILIDADES DE CLAMP
  // ============================================

  // SIN SALTOS (02-10): EQ y techo cambian en cada fase (~1,6 dB de golpe en toda la mezcla): rampa de ~80 ms.
  const moverSuave = (param, valor) => window._audioPool.moverSuave(param, valor, 0.08);

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function isMobileDevice() {
    if (typeof IS_MOBILE_DEVICE !== 'undefined') {
      return IS_MOBILE_DEVICE;
    }
    return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
      || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
  }

  // ============================================
  // GENERADORES DE CURVAS
  // ============================================

  /**
   * Genera curva de distorsión para wave shaper
   * @param {number} amount - Cantidad de distorsión (0-100+)
   * @returns {Float32Array} Curva de distorsión
   */
  function makeDistortionCurve(amount) {
    const k = Math.max(0, Number(amount) || 0);
    const deg = Math.PI / 180;
    const samples = CURVE_SAMPLES;
    const curve = new Float32Array(samples);

    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }

    return curve;
  }

  /**
   * Genera curva de soft clipper para el master bus
   * Previene clipping digital y añade calidez analógica
   * @param {number} amount - Cantidad de efecto (0-1)
   * @returns {Float32Array} Curva de soft clip
   */
  function makeSoftClipCurve(amount = 0.18) {
    const drive = clamp(Number(amount) || 0, 0, 1);
    const kneeStart = 0.78 - drive * 0.32;
    const shape = 1.6 + drive * 3.8;
    const samples = CURVE_SAMPLES;
    const curve = new Float32Array(samples);

    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      if (Math.abs(x) < kneeStart) {
        curve[i] = x;
      } else {
        const sign = x > 0 ? 1 : -1;
        const absX = Math.abs(x);
        curve[i] = sign * (kneeStart + (1 - kneeStart) * Math.tanh((absX - kneeStart) * shape));
      }
    }

    return curve;
  }

  /**
   * Genera curva de wavefolder
   * @param {number} amount - Cantidad de fold (0-1)
   * @returns {Float32Array} Curva de fold
   */
  function makeFoldCurve(amount) {
    const drive = 1 + amount * 16;
    const samples = CURVE_SAMPLES;
    const curve = new Float32Array(samples);

    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      let y = x * drive;
      while (y > 1 || y < -1) {
        y = y > 1 ? 2 - y : -2 - y;
      }
      curve[i] = y;
    }

    return curve;
  }

  /**
   * Genera curva de bit crusher
   * @param {number} amount - Cantidad de crush (0-1)
   * @returns {Float32Array} Curva de crush
   */
  function makeCrushCurve(amount) {
    const samples = CURVE_SAMPLES;
    const curve = new Float32Array(samples);
    const steps = Math.max(8, Math.round(2048 - amount * 2040));

    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1; // (samples − 1): el WaveShaper lee x = 0 justo en el centro (02-10: con «/ samples» salía continua)
      curve[i] = Math.round(x * steps) / steps;
    }

    return curve;
  }

  // ============================================
  // CONTROL DE COMPRESIÓN MASTER
  // ============================================

  // EL EMPUJE DEL VOLUMEN SOLO LLEGA HASTA DONDE LA MEZCLA TIENE MARGEN LIMPIO (30-09, oído: «se
  // oye muy mal cuando subo el volumen, muy denso, saturado»). Por encima de 100 % el volumen
  // multiplicaba el makeup ×1,5 a ciegas, y lo que hay detrás del makeup no es un limitador sino
  // el SOFT-CLIP (una tanh): el compresor de techo y el brick-wall ni se enteraban (0 dB y 0 %,
  // que es lo único que se miró el 29-09, y en minimal). Medido en directo, A/B alternado, 100 →
  // 150 %: techno pasa del 12 al 45 % de las muestras dentro de la rodilla y el crest cae de 6,7
  // a 3,9 dB; dnb 16 → 39 %. Jazz, en cambio, 0 % → 0 % (suena a −22 dB RMS: todo el margen del
  // mundo). El mismo ×1,5 es nivel en un género y distorsión en otro, y eso no lo sabe una tabla:
  // cambia con la cara y con la sección. Así que se MIDE: el nivel tras el compresor de cohesión
  // (antes del makeup), referido al makeup nominal, y de ahí cuánto empuje cabe sin meter la
  // mezcla más adentro del saturador. Un género que ya va al tope no sube: ahí el volumen que
  // falta es del amplificador, no del máster.
  // La referencia es el pasaje MÁS FUERTE del último minuto y medio, no el nivel del momento:
  // siguiendo el momento, el break subiría 3 dB y el drop bajaría esos 3 — un nivelador que se
  // come justo el contraste que hace la canción.
  const TECHO_RMS_DEL_EMPUJE_DB = -8.5;   // la rodilla está en −2,7 dB de pico; menos ~6 de crest de un golpe
  const SEGUNDOS_POR_TRAMO_DEL_EMPUJE = 10;
  const TRAMOS_QUE_RECUERDA_EL_EMPUJE = 9;
  let makeupNominalActual = 1;
  let ultimoNodoConMakeup = null;   // para distinguir el grafo recién nacido de un cambio de fase
  let margenLimpioDelEmpuje = 1;          // hasta que no se mide, no se concede nada
  let empujeAplicado = 1;
  let analizadorDelEmpuje = null;
  let compresorQueMideElEmpuje = null;
  let muestrasDelEmpuje = null;
  let temporizadorDelEmpuje = null;
  const maximosPorTramoDelEmpuje = new Map();

  function empujePedidoPorElUsuario(ctx) {
    // Nunca en un render offline: el volumen del usuario no se hornea en el PCM (la radio lo
    // aplica al reproducir).
    if (typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext) return 1;
    return clamp(Number(typeof state !== 'undefined' && state ? state.masterVol : 1) || 1, 1, 1.5);
  }

  function arrancarVigilanteDelEmpuje(ctx) {
    if (temporizadorDelEmpuje || !ctx) return;
    if (typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext) return;
    // Corre también por debajo de 100 %: cuando el usuario sube, el minuto y medio de historia
    // ya está medido y el primer empuje no sale a ciegas. Son 8 k muestras cinco veces por segundo.
    temporizadorDelEmpuje = setInterval(vigilarMargenDelEmpuje, 200);
  }

  function vigilarMargenDelEmpuje() {
    const ctx = typeof audioCtx !== 'undefined' ? audioCtx : null;
    const compresor = typeof masterCompressor !== 'undefined' ? masterCompressor : null;
    const makeupNode = typeof masterCompMakeup !== 'undefined' ? masterCompMakeup : null;
    if (!ctx || !compresor || !makeupNode || ctx.state !== 'running') return;
    // El grafo de un export offline no se mide (ahí el empuje pedido es 1) ni se le cuelga nada.
    if (typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext) return;
    if (compresorQueMideElEmpuje !== compresor) {
      // Grafo nuevo (o el primero): el analizador y la historia eran del anterior.
      if (compresorQueMideElEmpuje && analizadorDelEmpuje) {
        try { compresorQueMideElEmpuje.disconnect(analizadorDelEmpuje); } catch (e) { window.RedDeFallos?.avisar(e, 'soltar el analizador del empuje'); }
      }
      analizadorDelEmpuje = ctx.createAnalyser();
      analizadorDelEmpuje.fftSize = 8192;
      muestrasDelEmpuje = new Float32Array(analizadorDelEmpuje.fftSize);
      compresor.connect(analizadorDelEmpuje);
      compresorQueMideElEmpuje = compresor;
      maximosPorTramoDelEmpuje.clear();
    }
    analizadorDelEmpuje.getFloatTimeDomainData(muestrasDelEmpuje);
    let sumaDeCuadrados = 0;
    for (let indice = 0; indice < muestrasDelEmpuje.length; indice += 1) {
      sumaDeCuadrados += muestrasDelEmpuje[indice] * muestrasDelEmpuje[indice];
    }
    const nivelNominal = Math.sqrt(sumaDeCuadrados / muestrasDelEmpuje.length) * makeupNominalActual;

    const tramoActual = Math.floor(ctx.currentTime / SEGUNDOS_POR_TRAMO_DEL_EMPUJE);
    maximosPorTramoDelEmpuje.set(tramoActual, Math.max(nivelNominal, maximosPorTramoDelEmpuje.get(tramoActual) || 0));
    let nivelMasFuerteReciente = 0;
    for (const [tramo, maximoDelTramo] of maximosPorTramoDelEmpuje) {
      if (tramo <= tramoActual - TRAMOS_QUE_RECUERDA_EL_EMPUJE) maximosPorTramoDelEmpuje.delete(tramo);
      else if (maximoDelTramo > nivelMasFuerteReciente) nivelMasFuerteReciente = maximoDelTramo;
    }
    // Silencio (parado, o entre canciones): no dice nada del margen; se conserva el último.
    if (nivelMasFuerteReciente < 0.003) return;

    const techoDb = Number.isFinite(Number(window.EMPUJE_VOLUMEN_TECHO_DB)) ? Number(window.EMPUJE_VOLUMEN_TECHO_DB) : TECHO_RMS_DEL_EMPUJE_DB;
    margenLimpioDelEmpuje = clamp(Math.pow(10, techoDb / 20) / nivelMasFuerteReciente, 1, 1.5);
    const empujeNuevo = Math.min(empujePedidoPorElUsuario(ctx), margenLimpioDelEmpuje);
    if (Math.abs(20 * Math.log10(empujeNuevo / empujeAplicado)) < 0.1) return;
    // Baja deprisa (ha llegado un pasaje más fuerte y ya está entrando en el saturador) y sube
    // despacio (nadie tiene que oír el volumen moverse solo).
    const constanteDeRampa = empujeNuevo < empujeAplicado ? 0.12 : 1.5;
    empujeAplicado = empujeNuevo;
    if (window.RejillaDelCompas) window.RejillaDelCompas.programarObjetivo(makeupNode.gain, makeupNominalActual * empujeAplicado, ctx, constanteDeRampa);
    else makeupNode.gain.setTargetAtTime(makeupNominalActual * empujeAplicado, ctx.currentTime, constanteDeRampa);
  }

  // EL VOLUMEN SE MUEVE COMO SE OYE (2026-12-07, «lo bajo hasta el 20 % y sigue oyéndose igual, y de repente baja del todo»).
  // El deslizador del máster es ganancia en línea recta (0..1,5) y el oído oye en decibelios: del 67 al 20 % del recorrido
  // solo hay 10 dB, y los cuatro últimos pasos del mando se llevaban todo lo demás (−13, −16, −22 dB y silencio). Además el
  // tercio de arriba es empuje que el máster casi nunca concede. Los mandos que mueve una persona (botones del mando móvil,
  // volumen de la fachada) hablan en POSICIÓN (0..1) y aquí se traduce al valor del deslizador con la curva cuadrática de
  // un potenciómetro de audio, la misma de las grabaciones del mando (mando-pistas.js): cada paso se nota parecido y el
  // final baja suave hasta callar. El deslizador de la vista completa y la ley del máster no cambian.
  // El empuje por encima del nominal (1..1,5) ocupa solo la décima de arriba del recorrido: cuando la mezcla va al tope y
  // el máster no lo concede, la zona en la que «no pasa nada» son dos pulsaciones y no un tercio del mando.
  const VOLUMEN_MINIMO_QUE_SUENA = 0.01;   // el paso del deslizador: por debajo se redondearía a silencio
  const POSICION_DEL_NOMINAL = 0.9;
  function valorDelVolumenEnLaPosicion(posicion, valorMaximo = 1.5) {
    const posicionAcotada = clamp(Number(posicion) || 0, 0, 1);
    if (posicionAcotada <= 0) return 0;
    const tramo = posicionAcotada / POSICION_DEL_NOMINAL;
    const valor = tramo <= 1 ? tramo * tramo : 1 + (valorMaximo - 1) * (posicionAcotada - POSICION_DEL_NOMINAL) / (1 - POSICION_DEL_NOMINAL);
    return Math.max(VOLUMEN_MINIMO_QUE_SUENA, Math.round(valor * 100) / 100);
  }
  function posicionDelVolumen(valor, valorMaximo = 1.5) {
    const valorAcotado = clamp(Number(valor) || 0, 0, valorMaximo);
    if (valorAcotado <= 1) return POSICION_DEL_NOMINAL * Math.sqrt(valorAcotado);
    return POSICION_DEL_NOMINAL + (1 - POSICION_DEL_NOMINAL) * (valorAcotado - 1) / Math.max(0.01, valorMaximo - 1);
  }

  /** Cuánto del volumen pedido por encima de 100 % se está aplicando de verdad (1 = nada). */
  function empujeEfectivoDelUsuario() {
    return empujeAplicado;
  }

  /** ¿Pide el usuario más volumen del que la mezcla puede dar limpio? Lo leen los deslizadores para decirlo. */
  function volumenPedidoAlTope() {
    const empujePedido = empujePedidoPorElUsuario(typeof audioCtx !== 'undefined' ? audioCtx : null);
    return empujePedido > 1.02 && empujeAplicado < empujePedido - 0.03;
  }

  /**
   * Configura el compresor master
   * Diseñado para "glue" suave sin destruir dinámicas
   * @param {number} amount - Cantidad de compresión (0-1)
   */
  function setMasterCompression(amount) {
    // Usar la variable global masterCompressor si existe
    const compressor = typeof masterCompressor !== 'undefined' ? masterCompressor : null;
    if (!compressor) return;

    const amt = clamp(Number(amount) || 0, 0, 1);

    // Compresor transparente, solo cohesión
    const threshold = -18 + amt * 12; // -18dB a -6dB
    const ratio = 1.2 + amt * 2;      // 1.2:1 a 3.2:1
    const knee = 20 - amt * 6;        // Knee muy suave
    const attack = 0.020 - amt * 0.010; // 20ms a 10ms
    const release = 0.20 + amt * 0.15;  // 200ms a 350ms

    // Cuando lo pide la sección (AjustesDelMotor) cae en su compás con el makeup; si no, como siempre, ya.
    const contextoDelCompresor = typeof audioCtx !== 'undefined' ? audioCtx : null;
    const fijar = (param, valor) => (window.RejillaDelCompas
      ? window.RejillaDelCompas.programarValor(param, valor, contextoDelCompresor) : (param.value = valor));
    fijar(compressor.threshold, threshold);
    fijar(compressor.knee, Math.max(8, knee));
    fijar(compressor.ratio, ratio);
    fijar(compressor.attack, Math.max(0.005, attack));
    fijar(compressor.release, release);

    // Makeup gain: compensa la pérdida de loudness aproximada tras compresión.
    // Fórmula empírica: threshold negativo * (1 - 1/ratio) * 0.5 en dB, convertido a linear.
    // Limitado para no romper el ceiling downstream.
    const makeupNode = typeof masterCompMakeup !== 'undefined' ? masterCompMakeup : null;
    if (makeupNode) {
      // Makeup CONSERVADOR: el AutoDJ ya sube buses (1.5/1.7) y EQ; un makeup auto
      // grande (hasta 1.9× ≈ +5.6 dB) sobre eso aplastaba transientes y ensuciaba.
      // Factor 0.5→0.4 y tope 1.9→1.45 (≈+3.2 dB máx): recupera nivel sin sobre-empujar.
      const makeupDb = Math.abs(threshold) * (1 - 1 / ratio) * 0.5;
      // LOUDNESS DRIVE para nivel "de club" en electrónicos: masterCompMakeup está JUSTO
      // antes del soft-clip → ceiling-comp (limiter ratio 10) → brick-wall (masterSafetyClip
      // 0.985), así que subirlo empuja más señal contra el limiter y gana loudness SIN
      // clipping digital (el brick-wall lo garantiza; el ceiling-comp lima el pico). Es la
      // palanca limpia frente a subir el pre-gain de bus (que ensucia). El VALOR por familia
      // lo fija mastering-chain.js en window.MASTER_LOUDNESS_DRIVE con el género que procesa
      // (options.genre); aquí solo se lee. OJO: no derivar el drive de state.autoComposerGenre
      // en este punto — en las transiciones va desfasado y el drive se filtra al género
      // equivocado (medido: jazz/arabic subían +5 dB). Tope 2.6 (~+8 dB de makeup).
      // VOLUMEN GLOBAL DEL USUARIO (2026-08-01, "la app suena muy baja"): multiplicador
      // sobre el drive por familia — ESTA es la palanca limpia (pre soft-clip→ceiling→
      // brick-wall: gana loudness sin clipping). A/B en vivo:
      // window.MASTER_LOUDNESS_EXTRA (def 1.2 ≈ +1,6 dB; 1 = como antes; máx 1.6).
      const extraUsuario = clamp(Number(window.MASTER_LOUDNESS_EXTRA) || 1.2, 0.7, 1.6);
      const loudnessDrive = clamp((Number(window.MASTER_LOUDNESS_DRIVE) || 1) * extraUsuario, 1, 2.6);
      const ctx = typeof audioCtx !== 'undefined' ? audioCtx : null;
      // EL VOLUMEN DEL USUARIO POR ENCIMA DEL NOMINAL (29-09): de 1 a 1,5 empuja AQUÍ, no detrás
      // del limitador (ver applyMasterUserVolume) — pero solo HASTA DONDE HAY MARGEN LIMPIO
      // (30-09, ver vigilarMargenDelEmpuje): lo que la mezcla no puede dar limpio no se concede.
      makeupNominalActual = clamp(Math.pow(10, makeupDb / 20) * loudnessDrive, 1, 2.6);
      arrancarVigilanteDelEmpuje(ctx);
      empujeAplicado = Math.min(empujePedidoPorElUsuario(ctx), margenLimpioDelEmpuje);
      const makeupLin = makeupNominalActual * empujeAplicado;
      if (ctx) {
        // RAMPA MUSICAL (oído 08-26 "cambios de volumen exagerados y repentinos"): con
        // el drive por FASE (drop drive / body relief de fusión) este makeup cambia en
        // cada frontera de fase; a 0.05 s el salto (~±3 dB) sonaba a teletransporte.
        // 0.4 s ≈ llega en ~1,2 s: el máster ENTRA al drop, no se materializa.
        // Knob: window.MAKEUP_RAMP_SEC.
        const rampaMakeup = Number.isFinite(Number(window.MAKEUP_RAMP_SEC))
          ? Math.max(0.05, Math.min(2, Number(window.MAKEUP_RAMP_SEC))) : 0.4;
        // EN UN TROZO DE RADIO EL MÁSTER NACE YA A SU NIVEL (2026-10-01, oído en sueño: "muchos
        // altibajos"). Cada trozo trae un grafo nuevo con este nodo a 1, y la rampa musical lo
        // subía a ~2 en 1,2 s: +6 dB de entrada en la cabeza de CADA trozo, en todos los géneros
        // (es el valle que `sonda:costura` medía en techno sin dueño). La rampa es para los
        // cambios de fase dentro de una misma línea de tiempo, no para el nacimiento del grafo.
        const nodoRecienNacido = makeupNode !== ultimoNodoConMakeup;
        ultimoNodoConMakeup = makeupNode;
        if (nodoRecienNacido && typeof ctx.startRendering === 'function') makeupNode.gain.setValueAtTime(makeupLin, 0);
        else if (window.RejillaDelCompas) window.RejillaDelCompas.programarObjetivo(makeupNode.gain, makeupLin, ctx, rampaMakeup);
        else makeupNode.gain.setTargetAtTime(makeupLin, ctx.currentTime, rampaMakeup);
      } else {
        makeupNode.gain.value = makeupLin;
      }
    }
  }

  /**
   * Configura el ceiling limiter master
   * @param {number} amount - Nivel de ceiling (0.75-1)
   */
  function setMasterCeiling(amount) {
    const limiter = typeof masterLimiter !== 'undefined' ? masterLimiter : null;
    if (!limiter) return;

    const ceiling = Math.max(0.75, Math.min(1, Number(amount) || 0.98));
    moverSuave(limiter.gain, ceiling);

    // Configurar ceiling compressor si existe
    const ceilingCompressor = typeof masterCeilingCompressor !== 'undefined' ? masterCeilingCompressor : null;
    if (!ceilingCompressor) return;

    // Map 0.75..1.0 -> threshold aprox -4dB..-0.5dB
    const norm = (ceiling - 0.75) / 0.25;
    // Con el limitador con anticipación activo, el compresor de techo (ratio 10, sin anticipación) se aparta
    // (umbral a 0 dB): el techo lo pone quien ve venir el pico (PLAN-DIEZ F2.3).
    const limitadorActivo = Boolean(window.LimitadorDeMaster && window.LimitadorDeMaster.estado().activo);
    moverSuave(ceilingCompressor.threshold, limitadorActivo ? 0 : -4 + norm * 3.5);
  }

  /**
   * Configura el fuzz/distorsión master
   * @param {number} amount - Cantidad de fuzz (0-1+)
   */
  function setMasterFuzz(amount) {
    const fuzzNode = typeof masterFuzzNode !== 'undefined' ? masterFuzzNode : null;
    if (!fuzzNode) return;

    const intensity = Math.max(0, amount);
    fuzzNode.curve = makeDistortionCurve(intensity * 55);
    // 4x suena algo más fino en desktop, pero en móvil dispara CPU del WaveShaper.
    // Cuando el hilo de audio no llega, el resultado percibido no es "mejor fuzz":
    // son underruns, lentitud y suciedad. 2x conserva antialiasing sin forzar tanto.
    // Por la política común (tope 2x medido el 12-10, create-audio-graph.js): el 4x no se oía.
    if (typeof window.aplicarOversampleSaturador === 'function') window.aplicarOversampleSaturador(fuzzNode, '2x');
    else fuzzNode.oversample = '2x';

    // Actualizar tone shaping si la función existe
    if (typeof updateMasterPostToneShaping === 'function') {
      updateMasterPostToneShaping();
    } else {
      MasterChain.updatePostToneShaping();
    }
  }

  /**
   * Actualiza el shaping de tono post-fuzz
   * Ajusta lowpass, presence y sub tight basado en el fuzz y género
   */
  function updatePostToneShaping() {
    const ctx = typeof audioCtx !== 'undefined' ? audioCtx : null;
    const lowpassNode = typeof masterPostFuzzLowpassNode !== 'undefined' ? masterPostFuzzLowpassNode : null;
    const presenceNode = typeof masterPostFuzzPresenceNode !== 'undefined' ? masterPostFuzzPresenceNode : null;
    const subTightNode = typeof masterPostFuzzSubTightNode !== 'undefined' ? masterPostFuzzSubTightNode : null;

    if (!ctx || !lowpassNode || !presenceNode || !subTightNode) return;

    const stateRef = typeof state !== 'undefined' ? state : { masterFuzz: 0, autoComposerGenre: 'mixed' };
    const fuzz = clamp(Number(stateRef.masterFuzz) || 0, 0, 1.4);
    const genre = String(stateRef.autoComposerGenre || 'mixed').toLowerCase();

    // Determinar si es un género con bajos pesados
    const bassHeavyGenres = ['dubstep', 'trap', 'hip-hop', 'bass', 'drum-and-bass', 'dnb'];
    const bassHeavy = bassHeavyGenres.includes(genre);

    const mobileLike = isMobileDevice() || window.innerWidth <= 980;

    const lowpassHz = Math.max(9800, Math.min(20000, 18400 - fuzz * 5200 - (mobileLike ? 1400 : 0)));
    const presenceBase = Math.max(-4.8, Math.min(0.6, -fuzz * 2.1 - (mobileLike ? 0.4 : 0) - (bassHeavy ? 0.35 : 0)));
    const subTightHz = Math.max(20, Math.min(42, 24 + fuzz * 8 + (bassHeavy ? 6 : 0) + (mobileLike ? 2 : 0)));

    // (El espejo window.masterPostPresenceBaseGain se ELIMINÓ: no tenía lectores.
    // La global real es el `let` de app.js, que actualiza la ruta viva
    // update-master-post-tone-shaping.js con escritura bare; esta función es fallback.)

    lowpassNode.frequency.setTargetAtTime(lowpassHz, ctx.currentTime, 0.06);
    presenceNode.gain.setTargetAtTime(presenceBase, ctx.currentTime, 0.08);
    subTightNode.frequency.setTargetAtTime(subTightHz, ctx.currentTime, 0.08);

    // AIRE ADAPTATIVO (highshelf ~13k): da brillo "pro" en géneros LIMPIOS (salsa/jazz/
    // pop/electrónica melódica), pero en los CAÑEROS (mucho fuzz: metal/punk/hardrock/
    // hardcore...) sumar aire = fizz/aspereza sobre armónicos ya agudos Y enmascara el
    // bajo (el oído sigue los agudos). A más distorsión, MENOS aire. bassHeavy también
    // baja (boom+aire = áspero). Antes el aire era fijo +2.6 dB para TODO → los cañeros
    // se oían saturados/ásperos y "sin bajo". Opt-out: window.MASTER_AIR_BASE.
    const airNode = typeof masterAirNode !== 'undefined' ? masterAirNode : null;
    if (airNode && airNode.gain) {
      const baseAir = Number.isFinite(Number(window.MASTER_AIR_BASE))
        ? Number(window.MASTER_AIR_BASE)
        : (mobileLike ? 1.4 : 2.6);
      const airTarget = Math.max(0.3, baseAir * clamp(1 - fuzz * 3, 0.2, 1) * (bassHeavy ? 0.7 : 1));
      airNode.gain.setTargetAtTime(airTarget, ctx.currentTime, 0.1);
    }
  }

  // ============================================
  // EQ MASTER
  // ============================================

  /**
   * Activa/desactiva el EQ master
   * @param {boolean} enabled - Estado del EQ
   */
  function setMasterEqEnabled(enabled) {
    const stateRef = typeof state !== 'undefined' ? state : {};
    stateRef.masterEqEnabled = Boolean(enabled);

    // Reconectar SOLO si cambia (02-10): en caliente, en cada fase, podía dejar un bloque sin señal.
    if (typeof reconnectMasterToneChain === 'function') reconnectMasterToneChain({ siCambia: true });
    else MasterChain.reconnectToneChain();

    // Actualizar UI
    const btn = document.getElementById('masterEqToggleBtn');
    if (btn) {
      btn.textContent = enabled ? 'EQ activa' : 'EQ inactiva';
      btn.classList.toggle('active', enabled);
      btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }
  }

  /**
   * Configura las bandas del EQ master
   * @param {number} low - Ganancia de graves (-12 a +12 dB)
   * @param {number} mid - Ganancia de medios (-12 a +12 dB)
   * @param {number} high - Ganancia de agudos (-12 a +12 dB)
   */
  function setMasterEqBands(low, mid, high) {
    const stateRef = typeof state !== 'undefined' ? state : {};

    stateRef.masterEqLow = clamp(Number(low) || 0, -12, 12);
    stateRef.masterEqMid = clamp(Number(mid) || 0, -12, 12);
    stateRef.masterEqHigh = clamp(Number(high) || 0, -12, 12);

    const lowNode = typeof masterEqLowNode !== 'undefined' ? masterEqLowNode : null;
    const midNode = typeof masterEqMidNode !== 'undefined' ? masterEqMidNode : null;
    const highNode = typeof masterEqHighNode !== 'undefined' ? masterEqHighNode : null;

    if (lowNode) moverSuave(lowNode.gain, stateRef.masterEqLow);
    if (midNode) moverSuave(midNode.gain, stateRef.masterEqMid);
    if (highNode) moverSuave(highNode.gain, stateRef.masterEqHigh);

    // Actualizar UI
    const lowInput = document.getElementById('masterEqLow');
    const midInput = document.getElementById('masterEqMid');
    const highInput = document.getElementById('masterEqHigh');

    if (lowInput) lowInput.value = String(stateRef.masterEqLow);
    if (midInput) midInput.value = String(stateRef.masterEqMid);
    if (highInput) highInput.value = String(stateRef.masterEqHigh);
  }

  /**
   * Aplica un preset de EQ master
   * @param {string} preset - Nombre del preset: flat, punch, warm, air, mobile, tiny
   */
  function applyMasterEqPreset(preset) {
    const presets = {
      flat: [0, 0, 0],
      punch: [3.5, -1.5, 2.5],
      warm: [2.5, 1.2, -1.4],
      air: [-1, 1.8, 4.2],
      mobile: [-3.2, 1.4, 2.2],
      tiny: [-5.2, 1.8, 2.8]
    };

    const values = presets[preset];
    if (values) {
      setMasterEqBands(values[0], values[1], values[2]);
      setMasterEqEnabled(true);
    }
  }

  /**
   * Aplica preset de EQ automático según el tamaño de viewport
   */
  function applyAutoEqPresetForViewport() {
    if (window.innerWidth <= 390) {
      applyMasterEqPreset('tiny');
    } else {
      applyMasterEqPreset('mobile');
    }
  }

  /**
   * Reconecta la cadena de tono master (drive -> EQ -> fuzz)
   */
  function reconnectToneChain() {
    const drive = typeof driveNode !== 'undefined' ? driveNode : null;
    const fuzz = typeof masterFuzzNode !== 'undefined' ? masterFuzzNode : null;
    const lowNode = typeof masterEqLowNode !== 'undefined' ? masterEqLowNode : null;
    const midNode = typeof masterEqMidNode !== 'undefined' ? masterEqMidNode : null;
    const highNode = typeof masterEqHighNode !== 'undefined' ? masterEqHighNode : null;
    const stateRef = typeof state !== 'undefined' ? state : { masterEqEnabled: false };

    if (!drive || !fuzz) return;

    // Desconectar nodos
    try { drive.disconnect(); } catch {}
    try { lowNode?.disconnect(); } catch {}
    try { midNode?.disconnect(); } catch {}
    try { highNode?.disconnect(); } catch {}

    // Reconectar según estado del EQ
    if (stateRef.masterEqEnabled && lowNode && midNode && highNode) {
      drive.connect(lowNode);
      lowNode.connect(midNode);
      midNode.connect(highNode);
      highNode.connect(fuzz);
    } else {
      drive.connect(fuzz);
    }
  }

  // ============================================
  // MONO CHECK
  // ============================================

  /**
   * Activa/desactiva el mono check
   * @param {boolean} enabled - Estado del mono check
   */
  function setMonoCheck(enabled) {
    const active = Boolean(enabled);
    const stateRef = typeof state !== 'undefined' ? state : {};
    stateRef.masterMonoCheck = active;

    const stereoGain = typeof masterStereoOutGain !== 'undefined' ? masterStereoOutGain : null;
    const monoGain = typeof masterMonoOutGain !== 'undefined' ? masterMonoOutGain : null;

    if (stereoGain && monoGain) {
      stereoGain.gain.value = active ? 0 : 1;
      monoGain.gain.value = active ? 1 : 0;
    }

    // Actualizar UI
    const btn = document.getElementById('monoCheckBtn');
    if (btn) {
      btn.textContent = active ? 'Mono activo' : 'Mono inactivo';
      btn.classList.toggle('active', active);
    }
  }

  // ============================================
  // SOFT CLIPPER AUTO DJ
  // ============================================

  /**
   * Aplica configuración de soft clip para Auto DJ
   */
  function applySoftClipSettings() {
    const softClipper = typeof masterSoftClipper !== 'undefined' ? masterSoftClipper : null;
    const safetyTrim = typeof masterSafetyTrim !== 'undefined' ? masterSafetyTrim : null;
    const ctx = typeof audioCtx !== 'undefined' ? audioCtx : null;
    const stateRef = typeof state !== 'undefined' ? state : {};

    if (!softClipper) return;

    const active = Boolean(stateRef.autoComposerEnabled && stateRef.autoComposerSoftClipEnabled);
    const amount = active ? clamp((Number.isFinite(Number(stateRef.autoComposerSoftClipAmount)) ? Number(stateRef.autoComposerSoftClipAmount) : 0.58), 0, 1) : 0.18;

    softClipper.curve = makeSoftClipCurve(amount);

    if (safetyTrim && ctx) {
      const targetTrim = active ? clamp(1 - amount * 0.22, 0.76, 1) : 1;
      safetyTrim.gain.setTargetAtTime(targetTrim, ctx.currentTime, active ? 0.05 : 0.08);
    }
  }

  // ============================================
  // DRIVE
  // ============================================

  /**
   * Configura el drive master
   * @param {number} amount - Cantidad de drive (0-100)
   */
  function setDrive(amount) {
    const drive = typeof driveNode !== 'undefined' ? driveNode : null;
    if (!drive) return;

    // Escala global del drive del máster (live-tunable vía window.MASTER_DRIVE_SCALE).
    // Ver nota en master-chain-setters.js (copia que gana por orden de carga): el drive
    // por género (5-16/30) acumulado ensuciaba la mezcla en todos los géneros.
    const driveScale = Number.isFinite(Number(window.MASTER_DRIVE_SCALE)) ? Number(window.MASTER_DRIVE_SCALE) : 0.6;
    drive.curve = makeDistortionCurve(Math.max(0, Number(amount) || 0) * driveScale);
    drive.oversample = '2x';
  }

  // ============================================
  // INFORMACIÓN DE DIAGNÓSTICO
  // ============================================

  /**
   * Obtiene información de la cadena master
   * @returns {Object} Estado de la cadena master
   */
  function getMasterChainInfo() {
    const stateRef = typeof state !== 'undefined' ? state : {};

    return {
      compression: stateRef.masterComp || 0,
      ceiling: stateRef.masterCeiling || 0.98,
      fuzz: stateRef.masterFuzz || 0,
      eqEnabled: stateRef.masterEqEnabled || false,
      eqLow: stateRef.masterEqLow || 0,
      eqMid: stateRef.masterEqMid || 0,
      eqHigh: stateRef.masterEqHigh || 0,
      monoCheck: stateRef.masterMonoCheck || false,
      nodes: {
        compressor: typeof masterCompressor !== 'undefined' && !!masterCompressor,
        limiter: typeof masterLimiter !== 'undefined' && !!masterLimiter,
        softClipper: typeof masterSoftClipper !== 'undefined' && !!masterSoftClipper,
        fuzz: typeof masterFuzzNode !== 'undefined' && !!masterFuzzNode,
        eqLow: typeof masterEqLowNode !== 'undefined' && !!masterEqLowNode,
        eqMid: typeof masterEqMidNode !== 'undefined' && !!masterEqMidNode,
        eqHigh: typeof masterEqHighNode !== 'undefined' && !!masterEqHighNode
      }
    };
  }

  // ============================================
  // EXPORTACIÓN
  // ============================================

  const MasterChain = {
    // Generadores de curvas
    makeDistortionCurve,
    makeSoftClipCurve,
    makeFoldCurve,
    makeCrushCurve,

    // Control de compresión/limitación
    setMasterCompression,
    empujeEfectivoDelUsuario,
    volumenPedidoAlTope,
    valorDelVolumenEnLaPosicion,
    posicionDelVolumen,
    setMasterCeiling,
    setMasterFuzz,
    updatePostToneShaping,
    setDrive,

    // EQ
    setMasterEqEnabled,
    setMasterEqBands,
    applyMasterEqPreset,
    applyAutoEqPresetForViewport,
    reconnectToneChain,

    // Mono
    setMonoCheck,

    // Auto DJ
    applySoftClipSettings,

    // Diagnóstico
    getMasterChainInfo,

    // Utilidades
    clamp
  };

  // Exportación dual
  window.MasterChain = MasterChain;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MasterChain;
  }

  console.log('[MasterChain] Módulo cargado');

})();
