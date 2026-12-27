/**
 * LA PUERTA DE CALIDAD DE LA RADIO — el nivel de calidad según el género y la máquina, y la
 * medición de cada trozo renderizado (medios, graves, RMS) antes de dejarlo sonar, con el
 * limitador suave de la reproducción.
 *
 * Extraída de src/export/render-ahead-probe.js el 2026-09-29 con
 * scripts/refactor/trocear-familia.js: el motor de la radio se queda allí; lo que usa de él
 * llega por window.UtilesDeRadio.
 */
(function() {
  'use strict';

  // ESCALERA DE CALIDAD del render (governor offline): si el render no llega a tiempo
  // real (móvil débil, género caro), bajar escalones hasta llegar; subir cuando sobra.
  // Nivel 0 = calidad plena · 1 = 24kHz · 2 = 22kHz + voz económica · 3 = 16kHz.
  // TODOS los niveles llevan la MÚSICA COMPLETA — solo cambia la fidelidad.
  function aplicarNivelCalidadRadio(nivel) {
    const w = window;
    if (window.UtilesDeRadio.RadioEstado.nivelCalidad !== nivel) {
      window.UtilesDeRadio.apuntarRadio('calidad', `nivel ${window.UtilesDeRadio.RadioEstado.nivelCalidad} → ${nivel} (${nivel === 0 ? 'plena' : 'degradada'})`);
    }
    window.UtilesDeRadio.RadioEstado.nivelCalidad = nivel;
    // El oversample de los cuatro saturadores depende del nivel: con la calidad ya
    // recortada (nivel ≥ 2) se apaga para no gastar CPU justo cuando falta — a esas
    // alturas de la degradación quien controla el alias es la atenuación por Nyquist de
    // mastering-chain, que es gratis. Ver create-audio-graph.
    if (typeof window.refrescarOversampleSaturadores === 'function') {
      try { window.refrescarOversampleSaturadores(); } catch (e) { window.RedDeFallos?.anotar(e, 'puerta-de-calidad-de-radio.js · aplicarNivelCalidadRadio'); /* nunca romper el render */ }
    }
    // FILOSOFÍA (07-16, "música completa en vivo, no archivos"): degradar FIDELIDAD
    // antes que MÚSICA. Nivel 3 = banda COMPLETA (densidad 1, 12 voces, con pegada) a
    // 16 kHz — antes empobrecía voces/densidad ("música rudimentaria de 2 pistas").
    // Medido sobre la telemetría del usuario (0.82× en el suelo viejo): completo a
    // 16k + voz económica ≈ 1.15× → por encima de tiempo real CON TODA la música.
    if (nivel >= 3) { if (window.UtilesDeRadio.RadioEstado.sampleRate !== 16000) window.UtilesDeRadio.fijarSampleRateRadio(16000); }
    else if (nivel >= 2 && window.UtilesDeRadio.RadioEstado.sampleRate > 22050) window.UtilesDeRadio.fijarSampleRateRadio(22050);
    else if (nivel >= 1 && window.UtilesDeRadio.RadioEstado.sampleRate > 24000) window.UtilesDeRadio.fijarSampleRateRadio(24000);
    else if (window.UtilesDeRadio.RadioEstado.sampleRate < 24000) window.UtilesDeRadio.fijarSampleRateRadio(24000);
    // MÓVIL nivel 0 → 32 kHz (07-24, "usar el margen para calidad, con cuidado algún género no lo tiene"):
    // el móvil se quedaba CLAVADO en 24 kHz (nyquist 12 kHz = sin aire/agudos) aunque el género tuviera
    // margen de sobra — solo el desktop subía a 44,1. Con margen MEDIDO (nivel 0 = ya probado + velocidad
    // holgada) subimos a 32 kHz (nyquist 16 kHz = agudos/aire, audible en auriculares). El "con cuidado":
    // solo nivel 0 (los géneros PESADOS rara vez lo alcanzan en móvil) Y con histéresis 2.6/1.9× para no
    // oscilar con el +33% de coste de 32k — género justo (velocidad tirada) vuelve a 24k. Knob:
    // window.AUDIO_MOBILE_SR_HQ=false.
    const esMovilRealSR = window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE;
    if (esMovilRealSR && nivel === 0) {
      // EL UMBRAL, COMO KNOB (2026-08-08, oído: "en modo radio la percusión tiene mucho
      // que mejorar"). El 2,6 se eligió con cuidado, pero es exigente para un móvil: si
      // no se alcanza, la radio se queda en 24 kHz = nyquist 12 kHz, y los platos y el
      // charles viven entre 8 y 16 kHz — pierden justo su parte alta y suenan apagados.
      // Es la hipótesis más plausible para esa queja y NO se puede confirmar desde aquí
      // (hace falta un móvil real). Se expone el umbral para poder probarlo en el
      // aparato: window.AUDIO_MOBILE_SR_HQ_VEL = 2.0 sube a 32 kHz antes; si aparecen
      // cortes, subirlo o AUDIO_MOBILE_SR_HQ=false. La histéresis de vuelta (1,9×) no se
      // toca: es la red que evita oscilar.
      const velMedidaSR = Number(window.UtilesDeRadio.RadioEstado.ultimaVelocidad) || 0;
      // 2,6 → 2,0 y vuelta 1,9 → 1,5 (2026-09-08, revisión de CPU de la radio en móvil,
      // sonda con móvil simulado y semilla fija: el render iba a 2,0-2,5× y la escalera
      // OSCILABA entre 24 y 32 kHz de una sesión a otra; con 2,6 un teléfono real, que
      // rinde 1,3-2×, no sale de 24 kHz nunca = Nyquist 12 kHz, "denso, sin claridad ni
      // brillo"). A 32 kHz el coste sube ~1,33×: un render a 2,0× en 24 k queda en ~1,5×,
      // margen de sobra; la vuelta a 24 k a 1,5× (medido EN 32 k) sigue dejando medio
      // trozo de colchón por trozo. La bajada de emergencia por segundos absolutos no se
      // toca. Knobs: AUDIO_MOBILE_SR_HQ_VEL (subida), AUDIO_MOBILE_SR_HQ_VUELTA (bajada).
      // 2,0 → 1,7 y vuelta 1,5 → 1,2, y la vuelta NUNCA con el colchón lleno (2026-10-07, móvil del usuario: ska a
      // 24 kHz "a veces desafina un poco"; forzado a 32 kHz, "mucho mejor"). Su render iba a 1,73-2,06× a 24 k, o
      // sea ~1,4× a 32 k: subía cuando un trozo pasaba de 2,0× y la vuelta a 1,5× lo bajaba enseguida, con el
      // colchón LLENO (20,8 de 19 s) — oscilaba y vivía en 24 k. 1,7× a 24 k ≈ 1,28× a 32 k, por encima de la
      // vuelta (1,2×): sin oscilación. La bajada de emergencia por segundos de colchón no cambia.
      const umbralSubidaSR = Number.isFinite(Number(window.AUDIO_MOBILE_SR_HQ_VEL))
        ? Number(window.AUDIO_MOBILE_SR_HQ_VEL) : 1.7;
      const umbralVueltaSR = Number.isFinite(Number(window.AUDIO_MOBILE_SR_HQ_VUELTA))
        ? Number(window.AUDIO_MOBILE_SR_HQ_VUELTA) : 1.2;
      const colchonLlenoSR = window.UtilesDeRadio.RadioEstado.colchonLleno === true;
      if (velMedidaSR > umbralSubidaSR && window.UtilesDeRadio.RadioEstado.sampleRate < 32000) window.UtilesDeRadio.fijarSampleRateRadio(32000);  // margen → aire
      else if (velMedidaSR > 0 && velMedidaSR < umbralVueltaSR && !colchonLlenoSR && window.UtilesDeRadio.RadioEstado.sampleRate > 24000) window.UtilesDeRadio.fijarSampleRateRadio(24000);  // se aprieta → back a 24k
    }
    // MÚSICA COMPLETA EN TODOS LOS NIVELES (regresión "faltan voces para parecer una
    // canción", 07-17): un intento de ahorro puso relief 0.92/0.85 + honest en niveles
    // 2/3 — pero relief<1 poda las micro-notas del relleno melódico (track-step-trigger,
    // la "tela" que hace canción) y HONEST_MOBILE_MODE recorta el presupuesto del
    // compositor (run-bar). Los géneros pesados ARRANCAN en nivel 2 en móvil → el
    // recorte sonaba desde el primer compás. El ahorro de nivel 2/3 sale de la
    // fidelidad (22/16 kHz) y de la voz económica, nunca de la música.
    w.MOBILE_DENSITY_RELIEF = 1; w.MOBILE_MAX_SUSTAINED_VOICES = 12; w.HONEST_MOBILE_MODE = false;
    // VOZ ECONÓMICA en niveles degradados: sin LFO de vibrato por nota (corre toda la
    // nota = de lo más caro por voz; inapreciable a estos niveles). Misma música,
    // nodos más baratos — la vía que pidió el usuario en vez de archivos pre-cocinados.
    w.__VOZ_ECONOMICA = nivel >= 2;
    // DRIVE DE BAJO A 2x EN NIVELES DEGRADADOS (2026-08-06, atribución con A/B SEMBRADO
    // — Math.random con mulberry32, misma canción exacta): el WaveShaper por voz a 4x de
    // los presets de bajo grave (infernalbass/reese/wobble/sub) es ~1/3 del coste de
    // render de dubstep (0,21×→0,29× solo con este knob; tube y unison dieron CERO).
    // El 4x existe contra el petardeo de alias del grave saturado — pero en nivel 2/3
    // la fidelidad ya está sacrificada (SR 22-24 kHz) y un filo leve gana a un CORTE.
    // Filosofía de la escalera intacta: el ahorro sale de la fidelidad, no de la música.
    w.BASS_DRIVE_4X = nivel < 2;
    // PEGADA DE GRAVES POR GÉNERO ("suena pobre y sin bass" con números sanos): en r19
    // se quitaron los realces GLOBALES porque industrial saturaba — pero la familia
    // electrónica/dura los NECESITA (el punch del sub es identidad). Realce moderado
    // SOLO para pesados: punch del rumble 0.5→0.7 y drums +5%. Knob: RADIO_BASS=0 apaga.
    const generoPegada = String(window.UtilesDeRadio.RadioEstado.generoNivelActual || '').toLowerCase();
    if (window.RADIO_BASS !== 0 && window.UtilesDeRadio.GENEROS_PESADOS.has(generoPegada)) {
      // 0.7 era demasiado con honest=false (rumble activo): el sub dominaba el RMS y
      // de rebote los picos capaban el boost de la puerta. 0.6 = pegada sin explosión.
      w.RUMBLE_PUNCH = 0.6;
      w.__drumTrimOverride = 1.05;
    } else {
      w.RUMBLE_PUNCH = undefined;
      w.__drumTrimOverride = undefined;
    }
    console.warn('[radio] nivel ' + nivel + ' para ' + (window.UtilesDeRadio.RadioEstado.generoNivelActual || '?') + ' (SR ' + window.UtilesDeRadio.RadioEstado.sampleRate + ')');
    // MEMORIA POR GÉNERO (auditoría móvil 07-16: el coste varía 2.2× entre géneros —
    // hardtechno 4.7× vs ambient 10.4× en el mismo equipo): cada género aprende y
    // recuerda SU nivel. Techno al nivel que le quepa SIN empobrecer a chillout.
    try {
      const mapa = JSON.parse(localStorage.getItem('RADIO_NIVEL_GEN') || '{}');
      if (window.UtilesDeRadio.RadioEstado.generoNivelActual) {
        mapa[window.UtilesDeRadio.RadioEstado.generoNivelActual] = nivel;
        localStorage.setItem('RADIO_NIVEL_GEN', JSON.stringify(mapa));
      }
    } catch (_e) { /* privado */ }
  }

  function nivelDeGenero(genero) {
    let guardado = NaN;
    try {
      const mapa = JSON.parse(localStorage.getItem('RADIO_NIVEL_GEN') || '{}');
      guardado = Number(mapa[genero]);
    } catch (_e) { /* privado */ }
    // El nivel 3 (pánico: honest/sin capas) NO se hereda entre sesiones — solo se
    // alcanza EN VIVO si de verdad hace falta. Evita arrancar castigado por el nivel
    // guardado de una sesión desastrosa anterior (p.ej. la regresión r45).
    // EXCEPCIÓN (oído móvil 07-23, "dubstep produce cortes"): los géneros PESADOS que
    // aprendieron nivel 3 lo HEREDAN — re-arrancar cada sesión en 2 significaba cortar
    // otra vez hasta re-aprender. Es auto-correctivo: la escalera SUBE calidad sola
    // cuando la velocidad sobra (vel>1.6 con colchón lleno → nivel−1).
    if (Number.isFinite(guardado)) {
      const topeHerencia = window.UtilesDeRadio.GENEROS_PESADOS.has(String(genero || '').toLowerCase()) ? 3 : 2;
      return Math.max(0, Math.min(topeHerencia, guardado));
    }
    const esMovil = (window.__NGM_REAL_MOBILE === true || IS_MOBILE_DEVICE);
    if (!esMovil) return 0;
    return window.UtilesDeRadio.GENEROS_PESADOS.has(String(genero || '').toLowerCase()) ? 2 : 0;
  }

  // ════════════════════════════════════════════════════════════════════════
  //  PUERTA DE CALIDAD OFFLINE: cada trozo se ANALIZA antes de sonar y se corrige.
  //  (a) Loudness consistente: normalización hacia un RMS objetivo con MEMORIA entre
  //      trozos (EMA — sin bombeos) y techo de pico 0.95. Sustituye al lazo de
  //      loudness por medidor, muerto offline ("unos géneros altos, otros bajos").
  //  (b) Mudez: pico < 0.01 → el trozo NO suena (el llamador siembra y salta).
  //  (c) Cortes internos: rachas de silencio digital >=50ms en medio → telemetría.
  // ════════════════════════════════════════════════════════════════════════
  // VOLUMEN GLOBAL DE LA RADIO (2026-08-01, "el volumen de la app está muy bajo"):
  // 0,14 ≈ −17 dBFS se quedaba corto → 0,16 (+1,2 dB). OJO: esta puerta RE-NORMALIZA
  // cada trozo al objetivo — por eso bajar los melódicos no baja el volumen global en
  // radio (el balance relativo SÍ cambia, con el retardo del colchón). El techo de
  // pico 0.95 y el limitador de playback protegen. A/B en vivo:
  // window.RADIO_LOUDNESS_RMS (0.14 = como antes; 0.18 ≈ +2 dB más).
  const puertaRmsObjetivo = () => Math.max(0.08, Math.min(0.22, Number(window.RADIO_LOUDNESS_RMS) || 0.16));

  function puertaDeCalidad(buffer) {
    const canales = [];
    for (let c = 0; c < buffer.numberOfChannels; c += 1) canales.push(buffer.getChannelData(c));
    const d = canales[0];
    // SONORIDAD PONDERADA (07-17, "melodías sueltas sin base"): el RMS crudo lo
    // arrastraba el sub — con kick-rumble+pegada activos (honest=false) los graves
    // dominaban la medida (kick 60-150Hz RMS 0.30 vs medios 0.147, MEDIDO) y la
    // puerta aplastaba la mezcla entera (gainNorm 0.61). En el transductor del móvil
    // el sub ni se oye → quedaban melodías flojitas. Como la ponderación K de LUFS:
    // la sonoridad se mide tras un paso-alto de un polo (~150 Hz) sobre la señal
    // submuestreada; el techo de PICO sigue sobre la señal CRUDA (protege el limitador).
    const coefPasoAlto = 1 / (1 + 2 * Math.PI * 150 * (4 / buffer.sampleRate));
    let pico = 0, suma = 0, n = 0, pasoAltoY = 0, muestraPrevia = 0;
    for (let i = 0; i < d.length; i += 4) {
      const x = d[i];
      const a = Math.abs(x);
      if (a > pico) pico = a;
      pasoAltoY = coefPasoAlto * (pasoAltoY + x - muestraPrevia);
      muestraPrevia = x;
      suma += pasoAltoY * pasoAltoY; n += 1;
    }
    const rms = Math.sqrt(suma / Math.max(1, n));
    if (pico < 0.01) return { mudo: true, pico, rms };
    // cortes internos (silencio digital >=50ms, ignorando el arranque)
    const sr = buffer.sampleRate;
    const minRun = Math.floor(sr * 0.05);
    let cortesInternos = 0, ini = -1;
    for (let i = Math.floor(sr * 0.1); i < d.length; i += 8) {
      if (Math.abs(d[i]) < 0.00005) { if (ini < 0) ini = i; }
      else if (ini >= 0) { if (i - ini >= minRun) cortesInternos += 1; ini = -1; }
    }
    // normalización con memoria (EMA suave). NO se reescriben muestras (millones de
    // multiplicaciones de hilo principal = veneno en background): el gain se aplica en
    // el NODO de ganancia al programar el trozo — coste CERO de CPU.
    const generoAhora = window.state?.autoComposerGenre || window.UtilesDeRadio.RadioEstado.generoNivelActual || window.UtilesDeRadio.RadioEstado.generoActual;
    const electronicaConBase = window.ExciterDeRadio.necesitaBackingGrooveRadio(generoAhora);
    const objetivo = Math.max(0.6, Math.min(1.8, puertaRmsObjetivo() / Math.max(0.02, rms)));
    const previo = Number(window.UtilesDeRadio.RadioEstado.gainNorm) || 1;
    let gain = previo * 0.7 + objetivo * 0.3;
    // GANANCIA POR CANCIÓN, NO POR TROZO (2026-09-03, oído: "algo baja el volumen poco a
    // poco y de repente sube de trompicón a mitad de una frase, en todos los géneros").
    // Cada trozo (~34 s) recalculaba su normalización y la aplicaba en su propio nodo:
    // cada frontera de trozo era un escalón de nivel sin relación con la música (los
    // trozos no caen en frases). Dentro de la misma canción la ganancia ahora deriva como
    // mucho un 3 % por trozo; al cambiar de canción se recalcula entera, como antes.
    const cancionDeLaPuerta = Number(window.state && window.state.autoComposerSongCounter) || 0;
    if (window.UtilesDeRadio.RadioEstado.gainNormCancion === cancionDeLaPuerta) {
      gain = Math.max(previo - 0.03, Math.min(previo + 0.03, gain));
    }
    window.UtilesDeRadio.RadioEstado.gainNormCancion = cancionDeLaPuerta;
    if (electronicaConBase) {
      // En radio electronica el render ya pasa por master/limitador offline. Si aqui
      // bajamos el chunk a 0.5 por un pico aislado, el movil deja de percibir kick+bajo
      // aunque la telemetria diga que estan dentro del buffer. La seguridad fina va en
      // el WaveShaper de playback; aqui solo evitamos niveles absurdos.
      //
      // TECHO 1,35 → 1,08/1,02 (2026-08-06, oído EN MÓVIL: "hard techno se satura
      // cuando suenan varios instrumentos", panel: norm 1,78 · nivel 3 · 24 kHz).
      // Con pico×gain=1,35 el tanh del playback (drive 1,18) trabaja en plena zona de
      // compresión: con pocos instrumentos los picos van bajos y suena limpio; cuando
      // el trozo se llena, TODOS los picos cabalgan el saturador = intermodulación de
      // la suma — y a 24 kHz esa distorsión ALIASA (la física medida del limitador).
      // Y EL DETALLE DECISIVO: el WaveShaper CLAMPA fuera de ±1 al extremo de la
      // curva — con pico 1,35 el 35% superior de la excursión sale RECORTADO PLANO
      // (hard clip a 0,93), no tanh suave. Techo 1,0 = los picos acaban justo donde
      // la curva aún es curva; a ≤24 kHz, 0,96 (margen para el overshoot del 2x).
      // Se pierde ~2,6 dB de loudness
      // móvil a cambio de la limpieza que pidió el oído. PUNTO CIEGO documentado: el
      // maratón de radio mide el PCM ANTES de esta ganancia y del shaper — su "0% al
      // techo" no ve esta saturación; solo el oído (o simular la cadena) la ve.
      // Knob: window.RADIO_CHUNK_PICO_TECHO (p.ej. ?  desde consola; 1.35 restaura).
      gain = Math.max(gain, 0.95);
      const techoChunk = Number.isFinite(Number(window.RADIO_CHUNK_PICO_TECHO))
        ? Math.max(0.8, Math.min(1.5, Number(window.RADIO_CHUNK_PICO_TECHO)))
        : ((Number(window.UtilesDeRadio.RadioEstado.sampleRate) || 44100) <= 24000 ? 0.96 : 1.0);
      if (pico * gain > techoChunk) gain = techoChunk / pico;
      gain = Math.max(gain, 0.9);
    } else if (pico * gain > 0.99) gain = 0.99 / pico;   // techo de pico: solo contra el clip real (0,95→0,99, 09-03: cada tope era un escalón hacia abajo)
    window.UtilesDeRadio.RadioEstado.gainNorm = gain;
    if (cortesInternos) window.UtilesDeRadio.RadioEstado.cortesInternos = (window.UtilesDeRadio.RadioEstado.cortesInternos || 0) + cortesInternos;
    return { mudo: false, pico, rms, gain: Number(gain.toFixed(2)), cortesInternos };
  }

  function perfilMediosBufferRadio(buffer) {
    if (!buffer || !buffer.length || !buffer.sampleRate) return null;
    const datos = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const alfa300 = (2 * Math.PI * 300 / sr) / (1 + 2 * Math.PI * 300 / sr);
    const muestrasPorVentana = Math.max(1, Math.round(sr * 0.5));
    const BARRAS = ['\u2581', '\u2582', '\u2583', '\u2584', '\u2585', '\u2586', '\u2587', '\u2588'];
    let lp300 = 0;
    const valores = [];
    for (let inicio = 0; inicio < datos.length; inicio += muestrasPorVentana) {
      const fin = Math.min(inicio + muestrasPorVentana, datos.length);
      let suma = 0;
      let n = 0;
      for (let i = inicio; i < fin; i += 2) {
        const x = datos[i];
        lp300 += alfa300 * (x - lp300);
        const medio = x - lp300;
        suma += medio * medio;
        n += 1;
      }
      valores.push(Math.sqrt(suma / Math.max(1, n)));
    }
    if (!valores.length) return null;
    const pico = Math.max(...valores);
    const escala = pico > 0 ? pico : 1;
    const sparkline = valores
      .map((v) => BARRAS[Math.max(0, Math.min(BARRAS.length - 1, Math.round((v / escala) * (BARRAS.length - 1))))])
      .join('');
    // Ventanas "vacías" = por debajo del 12% del pico del propio trozo.
    const vacias = valores.filter((v) => v < pico * 0.12).length;
    return { sparkline, vacias, ventanas: valores.length, pico: Number(pico.toFixed(3)) };
  }

  function medirBandasBufferRadio(buffer) {
    if (!buffer || !buffer.length || !buffer.sampleRate) return null;
    const datos = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const alfa150 = (2 * Math.PI * 150 / sr) / (1 + 2 * Math.PI * 150 / sr);
    const alfa300 = (2 * Math.PI * 300 / sr) / (1 + 2 * Math.PI * 300 / sr);
    let lp150 = 0, lp300 = 0, sumaGraves = 0, sumaMedios = 0;
    for (let i = 0; i < datos.length; i += 2) {
      const x = datos[i];
      lp150 += alfa150 * (x - lp150);
      lp300 += alfa300 * (x - lp300);
      sumaGraves += lp150 * lp150;
      const medio = x - lp300;
      sumaMedios += medio * medio;
    }
    const n = Math.max(1, Math.floor(datos.length / 2));
    return {
      graves: Number(Math.sqrt(sumaGraves / n).toFixed(3)),
      medios: Number(Math.sqrt(sumaMedios / n).toFixed(3)),
    };
  }

  function crearLimitadorSuavePlaybackRadio(ctx) {
    const nodo = ctx.createWaveShaper();
    const puntos = 2048;
    const curva = new Float32Array(puntos);
    const drive = 1.18;
    const normalizador = Math.tanh(drive);
    // ALIAS DEL LIMITADOR (2026-08-03, "el hardtechno en radio suena un poco sucio", oído
    // en MÓVIL). Un waveshaper tanh genera armónicos, y los que pasan de Nyquist se
    // pliegan hacia abajo como ruido inarmónico. Medido con esta curva exacta, variando
    // SOLO el oversample (energía inarmónica respecto al tono, con señal caliente):
    //     44,1 kHz → −41,9 dB y cae en 19,1 kHz (inaudible): por eso en escritorio no se oye
    //     32 kHz   → −41,9 dB y cae en 7 kHz
    //     24 kHz   → −21,9 dB y cae en 1 kHz  ← el centro del oído
    // Las tres condiciones se juntan solo en MÓVIL y con un género CALIENTE: allí la
    // escalera baja a 32/24 kHz, y a media amplitud el alias se desploma a −58 dB
    // (inaudible). hardtechno es el más caliente de los 64 géneros medidos en radio
    // (−11,9 dB RMS, pico −0,8 dBFS); gabber/industrial/hardcore van detrás.
    //
    // El oversample NO es gratis, y por eso esto estaba en "none": con 2x el filtrado de
    // sobremuestreo mete overshoot por encima de la curva y el pico se iba a 1,0538 =
    // CLIPPING digital, que suena peor que el alias (la misma trampa que documenta
    // masterSafetyClip en create-audio-graph). Medido: con techo 0,95 todavía se pasa
    // (1,0163); con 0,93 el pico queda en 0,9949. Los dos valores van ATADOS: bajar el
    // techo sin oversample solo perdería medio dB de volumen a cambio de nada.
    const suavizarAlias = true;
    const techoDeLaCurva = suavizarAlias ? 0.93 : 0.985;
    for (let i = 0; i < puntos; i += 1) {
      const x = (i / (puntos - 1)) * 2 - 1;
      curva[i] = techoDeLaCurva * (Math.tanh(x * drive) / normalizador);
    }
    nodo.curve = curva;
    nodo.oversample = suavizarAlias ? "2x" : "none";
    return nodo;
  }

  // EL TROZO, A LA TASA DE LA SALIDA CON UN FILTRO DE VERDAD (2026-11-13, oído: «la radio sale muy sucia y
  // con chisporroteos»). La radio renderiza a 16-44,1 kHz según la escalera, pero el contexto que suena va a
  // la tasa del aparato (48 kHz casi siempre). Un AudioBufferSourceNode con un buffer de otra tasa lo
  // remuestrea Chrome por INTERPOLACIÓN LINEAL, sin filtro: cada componente aguda deja imágenes
  // inarmónicas. Medido con un tono de 6 kHz: a 16 kHz, imagen en 10 kHz a −8 dB; a 24 kHz, en 18 kHz a
  // −15 dB; incluso 44,1→48 kHz deja una en 9,9 kHz a −32 dB. Platos y charles viven ahí: eso es el
  // chisporroteo. decodeAudioData remuestrea a la tasa del contexto con un sinc: las mismas imágenes caen
  // a −75…−101 dB, por ~3 ms de hilo principal (montar el WAV) y ~30 ms de decodificación por cada 10 s.
  // Si algo falla, el trozo suena como antes.
  function wavFlotanteDelBuffer(buffer) {
    const numeroDeCanales = buffer.numberOfChannels;
    const largo = buffer.length;
    const bytesDeDatos = largo * numeroDeCanales * 4;
    const vista = new DataView(new ArrayBuffer(44 + bytesDeDatos));
    const escribirTexto = (posicion, texto) => { for (let i = 0; i < texto.length; i += 1) vista.setUint8(posicion + i, texto.charCodeAt(i)); };
    escribirTexto(0, 'RIFF'); vista.setUint32(4, 36 + bytesDeDatos, true); escribirTexto(8, 'WAVE');
    escribirTexto(12, 'fmt '); vista.setUint32(16, 16, true);
    vista.setUint16(20, 3, true);   // 3 = coma flotante de 32 bits: sin cuantizar nada
    vista.setUint16(22, numeroDeCanales, true);
    vista.setUint32(24, buffer.sampleRate, true);
    vista.setUint32(28, buffer.sampleRate * numeroDeCanales * 4, true);
    vista.setUint16(32, numeroDeCanales * 4, true); vista.setUint16(34, 32, true);
    escribirTexto(36, 'data'); vista.setUint32(40, bytesDeDatos, true);
    const muestrasIntercaladas = new Float32Array(vista.buffer, 44);
    for (let canal = 0; canal < numeroDeCanales; canal += 1) {
      const datosDelCanal = buffer.getChannelData(canal);
      for (let indice = 0, destino = canal; indice < largo; indice += 1, destino += numeroDeCanales) {
        muestrasIntercaladas[destino] = datosDelCanal[indice];
      }
    }
    return vista.buffer;
  }

  async function remuestrearParaLaSalida(buffer, contextoDeSalida) {
    if (!buffer || !contextoDeSalida || typeof contextoDeSalida.decodeAudioData !== 'function') return buffer;
    if (buffer.sampleRate === contextoDeSalida.sampleRate) return buffer;
    try {
      const remuestreado = await contextoDeSalida.decodeAudioData(wavFlotanteDelBuffer(buffer));
      return remuestreado && remuestreado.length ? remuestreado : buffer;
    } catch (error) {
      window.RedDeFallos?.anotar(error, 'puerta-de-calidad-de-radio.js · remuestrearParaLaSalida');
      return buffer;
    }
  }

  // LA MEZCLA DEL DIRECTO EN CADA GRAFO NUEVO (2026-11-13, oído: «los graves se oyen muy altos, todo en la
  // radio; en el escritorio no pasa»). La radio monta un grafo desde cero en cada trozo (2-4 compases) y ese
  // grafo nace con los valores de fábrica. Dos cosas de la mezcla no se volvían a poner:
  //   · el máster del género (applyAutoDjMastering): solo corre cada 8 compases o al cambiar de fase, así que
  //     casi todos los trozos sonaban con la rama del sub limpio a 0,35 (house la quiere a ~0,05: +17 dB de
  //     grave), sin el EQ del género y con el paso-alto subsónico a 20 Hz en vez de 35;
  //   · los faders de los canales del grafo (bombo, caja, charles, palmas, bajo): a 1, cuando el estado los
  //     tiene a 0,94/0,82/0,82/0,75/0,56 (el bajo +5 dB). Las pistas melódicas ya nacen con su nivel.
  // Medido con lo que llega al altavoz, en house y techno: medios y agudos 7-12 dB por debajo del directo.
  // Todo se pone YA, a tiempo 0: las rampas y los setTargetAtTime del máster (τ 0,5 s) harían de cada trozo una
  // subida desde los valores de fábrica, un bombeo cada 2-4 compases.
  function aplicarAlInstante(accion) {
    const prototipo = AudioParam.prototype;
    const originales = {
      setTargetAtTime: prototipo.setTargetAtTime,
      linearRampToValueAtTime: prototipo.linearRampToValueAtTime,
      exponentialRampToValueAtTime: prototipo.exponentialRampToValueAtTime,
    };
    const fijarYa = function (valor) {
      try { this.cancelScheduledValues(0); this.setValueAtTime(valor, 0); }
      catch (error) { window.RedDeFallos?.anotar(error, 'puerta-de-calidad-de-radio.js · aplicarAlInstante'); }
      return this;
    };
    prototipo.setTargetAtTime = fijarYa;
    prototipo.linearRampToValueAtTime = fijarYa;
    prototipo.exponentialRampToValueAtTime = fijarYa;
    try { accion(); }
    finally { Object.assign(prototipo, originales); }
  }

  function reponerLaMezclaEnElGrafoNuevo() {
    const estado = window.state;
    if (!estado) return;
    aplicarAlInstante(() => {
      const canalesDelGrafo = window.channels || {};
      Object.entries(estado.channels || {}).forEach(([pista, canalDelEstado]) => {
        const volumen = Number(canalDelEstado && canalDelEstado.volume);
        const nodo = canalesDelGrafo[pista] && canalesDelGrafo[pista].gain;
        if (Number.isFinite(volumen) && nodo && nodo.gain) nodo.gain.setValueAtTime(Math.max(0, volumen), 0);
      });
      if (typeof window.applyAutoDjMastering === 'function') {
        try {
          window.applyAutoDjMastering({
            genre: estado.autoComposerGenre,
            phase: estado.autoComposerMacroPhase,
            intensity: estado.autoComposerIntensity,
            force: true,
          });
        } catch (error) { window.RedDeFallos?.anotar(error, 'puerta-de-calidad-de-radio.js · máster del género'); }
      }
    });
  }

  window.PuertaDeCalidadDeRadio = {
    reponerLaMezclaEnElGrafoNuevo,
    remuestrearParaLaSalida,
    aplicarNivelCalidadRadio,
    nivelDeGenero,
    puertaDeCalidad,
    perfilMediosBufferRadio,
    medirBandasBufferRadio,
    crearLimitadorSuavePlaybackRadio,
  };
})();
