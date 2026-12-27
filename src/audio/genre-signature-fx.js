/**
 * SONIDOS DE FIRMA POR GÉNERO — los "sonidillos" que hacen reconocible un estilo.
 * ============================================================================
 * Hay capas de FX para bastantes géneros (risers de EDM, textura industrial, cyber-fx,
 * vocal chops, atmósferas), pero faltaban los efectos MÁS identificables de todos: los que
 * uno oye medio segundo y ya sabe qué está sonando. Comprobado: ni crackle de vinilo, ni
 * sirena de sound-system, ni airhorn, ni reverse crash existían en ninguna parte del motor.
 *
 * Todos SINTETIZADOS, sin samples: no dependen de assets, viajan en el bundle y funcionan
 * igual en el render offline de la radio (se programan contra el reloj del contexto, no
 * contra el de pared — la trampa de [[radio-safety-timers-offline]]).
 *
 *  · CRACKLE DE VINILO — lofi, hiphop, chillout, breakbeat. Capa CONTINUA de fondo: ruido
 *    filtrado muy bajo con chasquidos dispersos. Es la seña del lofi, literalmente lo que
 *    lo separa de "un beat lento con jazz".
 *  · SIRENA DE SOUND-SYSTEM — jungle, raggamuffin, drum&bass, dubstep. El aullido de las
 *    raves de los 90, en frontera de sección.
 *  · REVERSE CRASH — trance, edm, house, techno, dubstep. Platillo del revés que crece y
 *    desemboca en el golpe. El anuncio de que va a pasar algo.
 *  · AIRHORN — jungle y raggamuffin, y muy de tarde en tarde: es un guiño, y repetido
 *    cansa en dos minutos.
 *  · ZAP / LÁSER — goa, psytrance, acid. El blip descendente del psicodélico.
 *
 * Dosificación: todos son ESPORÁDICOS y ligados a momentos musicales (frontera de fase,
 * cada N compases), nunca por compás. Un efecto de firma que suena siempre deja de ser una
 * firma y se convierte en un tic.
 *
 * Knobs: window.GENRE_SIGNATURE_FX = false (todo fuera) · GENRE_FX_VINYL / _SIREN /
 *        _REVERSE / _AIRHORN / _ZAP = false para apagar uno · GENRE_FX_GAIN (0..2).
 */
(function () {
  'use strict';

  // SOLTAR UN NODO DEL GRAFO, que es lo que cerró las fugas del 2026-09-15.
  // `disconnect()` sobre un nodo ya suelto LANZA, y aquí pasa continuamente: `onended` corre
  // después de que la cadena se haya soltado por otra vía, o dos veces por el mismo nodo
  // compartido. Eso NO es un fallo, así que no va a la RedDeFallos — pintaría al usuario una
  // franja de error por una limpieza normal. Pero tampoco puede seguir siendo un `catch {}`
  // suelto repetido en media docena de sitios: aquí el error se cuenta, y el contador se lee
  // desde consola con ensureGenreSignatureFx.nodosYaSueltos() si algún día hay que averiguar
  // si el grafo se está soltando por donde creemos.
  let nodosYaSueltos = 0;
  function soltarNodos(...nodos) {
    for (const nodo of nodos) {
      if (!nodo) continue;
      try { nodo.disconnect(); } catch (e) { nodosYaSueltos += 1; }
    }
  }

  const GENEROS_VINILO = /^(lofi|hiphop|chillout|breakbeat|trap)$/;
  const GENEROS_SIRENA = /^(jungle|raggamuffin|drumandbass|dubstep|asiandub)$/;
  const GENEROS_REVERSE = /^(trance|edm|house|techno|dubstep|deephouse|techhouse|psytrance|goa)$/;
  const GENEROS_AIRHORN = /^(jungle|raggamuffin)$/;
  const GENEROS_ZAP = /^(goa|psytrance|acid|psy|darkpsy)$/;

  const FUERZA_DEL_REVERSE_DE_PAD = 1.8;   // el reverse tocado desde el mando: mismo ruido, por encima de la canción
  let vinilo = null;            // { source, gain, genero, ctx }
  let ultimaFaseFx = null;
  let ultimoCompasFx = -1;

  function ganancia() {
    const g = Number(window.GENRE_FX_GAIN);
    return Number.isFinite(g) ? Math.max(0, Math.min(2, g)) : 1;
  }

  function generoActual() {
    return String((window.state && window.state.autoComposerGenre) || '').toLowerCase();
  }

  /** Ruido blanco reutilizable (2 s), creado una vez por contexto. */
  function bufferDeRuido(ctx, segundos) {
    const muestras = Math.max(1, Math.floor(ctx.sampleRate * (segundos || 2)));
    const buffer = ctx.createBuffer(1, muestras, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    for (let i = 0; i < muestras; i += 1) datos[i] = AzarDeAudio.tirar() * 2 - 1;
    return buffer;
  }

  // ── CRACKLE DE VINILO (capa continua) ────────────────────────────────────────────────
  // Un buffer de 4 s en bucle: siseo de fondo muy bajo + chasquidos dispersos. Se genera
  // una vez y se loopea, así que cuesta un solo nodo por sesión — no uno por compás.
  function bufferDeCrackle(ctx) {
    const segundos = 4;
    const muestras = Math.floor(ctx.sampleRate * segundos);
    const buffer = ctx.createBuffer(1, muestras, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    for (let i = 0; i < muestras; i += 1) datos[i] = (AzarDeAudio.tirar() * 2 - 1) * 0.06;   // siseo de superficie
    // Chasquidos: impulsos cortos y dispersos, con caída rápida. ~7 por segundo.
    const chasquidos = Math.floor(segundos * 7);
    for (let c = 0; c < chasquidos; c += 1) {
      const posicion = Math.floor(AzarDeAudio.tirar() * (muestras - 200));
      const fuerza = 0.25 + AzarDeAudio.tirar() * 0.5;
      const largo = 20 + Math.floor(AzarDeAudio.tirar() * 90);
      for (let k = 0; k < largo; k += 1) {
        datos[posicion + k] += fuerza * (1 - k / largo) * (AzarDeAudio.tirar() * 2 - 1);
      }
    }
    return buffer;
  }

  function pararVinilo() {
    if (!vinilo) return;
    try { vinilo.source.stop(); } catch (e) { nodosYaSueltos += 1; }   // ya parado: mismo caso
    soltarNodos(vinilo.source, vinilo.gain);
    vinilo = null;
  }

  function asegurarVinilo(ctx, destino, genero) {
    if (!GENEROS_VINILO.test(genero)) { pararVinilo(); return; }
    // También hay que recrearlo si cambió el CONTEXTO: en el render de la radio cada trozo
    // usa un OfflineAudioContext nuevo, y un nodo del contexto anterior no suena en el
    // siguiente (ni se puede conectar: lanza InvalidAccessError). Sin esta comprobación el
    // crackle sonaba en el primer trozo y desaparecía en todos los demás.
    if (vinilo && vinilo.genero === genero && vinilo.ctx === ctx) return;
    pararVinilo();
    try {
      const source = ctx.createBufferSource();
      source.buffer = bufferDeCrackle(ctx);
      source.loop = true;
      const paso = ctx.createBiquadFilter();
      paso.type = 'bandpass';
      paso.frequency.value = 2600;   // el vinilo cruje arriba, no retumba
      paso.Q.value = 0.5;
      const gain = ctx.createGain();
      // Muy bajo a propósito: tiene que estar DEBAJO de la música, notarse al quitarlo.
      gain.gain.value = 0.055 * ganancia();
      source.connect(paso); paso.connect(gain); gain.connect(destino);
      source.start();
      vinilo = { source, gain, genero, ctx };
    } catch (e) { vinilo = null; }
  }

  // ── ONE-SHOTS ────────────────────────────────────────────────────────────────────────

  // ── LIBERAR EL GRAFO ────────────────────────────────────────────────────────────────
  // Los one-shots de abajo (sirena, airhorn, reverse crash, zap) construían su cadena y no
  // la soltaban nunca: medido con `eval/censo-de-nodos-vivos.js` el 2026-09-15, este archivo
  // dejaba ~24 nodos vivos por cada dos minutos de house. Mismo patrón que el que arregló
  // `electronic-percussion.js`: `onended` dispara también en el render offline, y cuando
  // corre el golpe ya ha sonado, así que esto no cambia una sola nota.
  function liberarAlTerminar(fuente, ...nodos) {
    fuente.onended = () => {
      soltarNodos(fuente, ...nodos);
    };
  }

  /** Sirena de sound-system: dos tonos que se persiguen, con vibrato ancho y lento. */
  function sirena(ctx, destino, cuando, segundos) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('sirena', 'signature-fx'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const profundidad = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(720, cuando);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.5, cuando);
    profundidad.gain.setValueAtTime(240, cuando);
    lfo.connect(profundidad); profundidad.connect(osc.frequency);
    const paso = ctx.createBiquadFilter();
    paso.type = 'bandpass'; paso.frequency.value = 1400; paso.Q.value = 3;
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.exponentialRampToValueAtTime(0.16 * ganancia(), cuando + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + segundos);
    osc.connect(paso); paso.connect(gain); gain.connect(destino);
    liberarAlTerminar(osc, lfo, profundidad, paso, gain);
    lfo.onended = () => soltarNodos(lfo, profundidad);
    osc.start(cuando); lfo.start(cuando);
    osc.stop(cuando + segundos + 0.05); lfo.stop(cuando + segundos + 0.05);
  }

  /** Reverse crash: ruido que CRECE y corta seco — desemboca en el golpe siguiente. */
  function reverseCrash(ctx, destino, cuando, segundos, fuerza) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('reverse-crash', 'signature-fx'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const source = ctx.createBufferSource();
    source.buffer = bufferDeRuido(ctx, Math.max(0.5, segundos));
    const paso = ctx.createBiquadFilter();
    paso.type = 'highpass';
    paso.frequency.setValueAtTime(1200, cuando);
    paso.frequency.linearRampToValueAtTime(5200, cuando + segundos);   // se abre al crecer
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.exponentialRampToValueAtTime(0.22 * ganancia() * (fuerza || 1), cuando + segundos);
    gain.gain.linearRampToValueAtTime(0.0001, cuando + segundos + 0.03);   // corte seco
    source.connect(paso); paso.connect(gain); gain.connect(destino);
    liberarAlTerminar(source, paso, gain);
    source.start(cuando); source.stop(cuando + segundos + 0.06);
  }

  /** Airhorn: el claxon de sound-system. Tres armónicos con un bend corto de entrada. */
  function airhorn(ctx, destino, cuando, segundos) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('airhorn', 'signature-fx'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, cuando);
    gain.gain.exponentialRampToValueAtTime(0.15 * ganancia(), cuando + 0.05);
    gain.gain.setValueAtTime(0.15 * ganancia(), cuando + segundos * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + segundos);
    let ultimoOsc = null;
    for (const [multiplo, nivel] of [[1, 1], [2, 0.5], [3, 0.28]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(233 * multiplo * 0.94, cuando);        // entra un pelo bajo
      osc.frequency.exponentialRampToValueAtTime(233 * multiplo, cuando + 0.07);
      const parcial = ctx.createGain();
      parcial.gain.value = nivel;
      osc.connect(parcial); parcial.connect(gain);
      liberarAlTerminar(osc, parcial);
      osc.start(cuando); osc.stop(cuando + segundos + 0.05);
      ultimoOsc = osc;
    }
    const paso = ctx.createBiquadFilter();
    paso.type = 'lowpass'; paso.frequency.value = 3400;
    gain.connect(paso); paso.connect(destino);
    // El tramo común (gain → paso → destino) lo suelta el último armónico al apagarse; todos
    // paran en el mismo instante, así que cualquiera de ellos serviría.
    if (ultimoOsc) ultimoOsc.addEventListener('ended', () => {
      soltarNodos(gain, paso);
    });
  }

  /** Zap/láser psicodélico: caída rápida de frecuencia con resonancia. */
  function zap(ctx, destino, cuando) {
    try { window.TrazaDeGestos && window.TrazaDeGestos.marcar('zap', 'signature-fx'); } catch (e) { window.RedDeFallos?.avisar(e, 'TrazaDeGestos'); }
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2400, cuando);
    osc.frequency.exponentialRampToValueAtTime(120, cuando + 0.18);
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.setValueAtTime(5200, cuando);
    filtro.frequency.exponentialRampToValueAtTime(700, cuando + 0.18);
    filtro.Q.value = 9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.13 * ganancia(), cuando);
    gain.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.22);
    osc.connect(filtro); filtro.connect(gain); gain.connect(destino);
    liberarAlTerminar(osc, filtro, gain);
    osc.start(cuando); osc.stop(cuando + 0.25);
  }

  /**
   * Tick por compás. Lo llama run-bar-maintenance, como ensureEdmTransitionFx.
   * Los one-shots se atan a FRONTERA DE FASE o a rejillas largas: un efecto de firma que
   * suena cada compás deja de ser firma y pasa a ser un tic.
   */
  function ensureGenreSignatureFx(currentBar) {
    if (window.GENRE_SIGNATURE_FX === false) return;
    const ctx = window.audioCtx;
    if (!ctx) return;
    const genero = generoActual();
    const destino = window.busDelContexto(ctx, (window.channels && window.channels.instrument && window.channels.instrument.input), window.musicBus, window.masterBus);
    if (!destino) return;

    asegurarVinilo(ctx, destino, genero);

    const compas = Math.round(Number(currentBar) || 0);
    if (compas === ultimoCompasFx) return;      // un tick por compás, aunque nos llamen dos veces
    ultimoCompasFx = compas;

    const fase = String((window.state && window.state.autoComposerMacroPhase) || '').toLowerCase();
    const cambioDeFase = fase !== ultimaFaseFx;
    ultimaFaseFx = fase;
    const cuando = (window.RejillaDelCompas?.instante(ctx) ?? ctx.currentTime) + 0.02;
    // Determinista por compás: mismo compás → misma decisión (reproducible en headless).
    const dado = ((compas * 2654435761) >>> 0) % 100;

    // REVERSE CRASH: al ENTRAR en build/drop/peak. Es el anuncio, va antes del golpe.
    if (GENEROS_REVERSE.test(genero)
        && cambioDeFase && /(build|drop|peak|chorus)/.test(fase)) {
      try { reverseCrash(ctx, destino, cuando, 1.4); } catch (e) { window.RedDeFallos?.avisar(e, 'reverseCrash'); }
    }
    // UN SOLO GESTO POR COMPÁS (07-30, oído: "más variedad pero menos ordenada"). Los tres
    // de abajo miran sitios que se SOLAPAN entre sí y con el reverse de arriba: en un cambio
    // de fase hacia el drop que además caiga en compás múltiplo de 16, se disparaban reverse
    // + sirena + airhorn a la vez, y encima del barrido del director de FX. Cuatro gestos
    // juntos no se oyen como producción. El reverse se queda con el cambio de fase (es EL
    // gesto de la transición) y los otros tres ceden ese compás.
    //
    // OJO: el reverse de arriba ya ha sonado cuando se evalúa esto, así que "ocupado" cuenta
    // también su compás — por eso la sirena, que apuntaba al MISMO sitio, pasa a sonar en
    // los cambios de fase que el reverse no cubre (los que no son build/drop/peak/chorus).
    const compasConDueno = (typeof window.fxDirectorCompasOcupado === 'function')
      ? window.fxDirectorCompasOcupado() : false;
    // SIRENA: en frontera de fase enérgica, y no siempre.
    if (GENEROS_SIRENA.test(genero) && !compasConDueno
        && cambioDeFase && /(drop|peak|groove)/.test(fase) && dado < 55) {
      try { sirena(ctx, destino, cuando, 1.8); } catch (e) { window.RedDeFallos?.avisar(e, 'sirena'); }
    }
    // AIRHORN: guiño. Muy de tarde en tarde (cada 16 compases y con suerte).
    if (GENEROS_AIRHORN.test(genero) && !compasConDueno
        && compas % 16 === 0 && dado < 22) {
      try { airhorn(ctx, destino, cuando, 0.9); } catch (e) { window.RedDeFallos?.avisar(e, 'airhorn'); }
    }
    // ZAP: el blip psicodélico, cada 4 compases y a veces.
    if (GENEROS_ZAP.test(genero) && !compasConDueno
        && compas % 4 === 0 && dado < 38) {
      try { zap(ctx, destino, cuando); } catch (e) { window.RedDeFallos?.avisar(e, 'zap'); }
    }
  }

  /** Al salir del género (o parar), el crackle no puede quedarse colgado. */
  /** Reverse crash a demanda (pieza del drop): mismo destino que las firmas del género. */
  function dispararReverseCrash(segundos, cuandoPedido, destinoDePad) {
    const ctx = contextoDelDisparo(destinoDePad);
    if (!ctx) return false;
    const destino = destinoDePad || window.busDelContexto(ctx, (window.channels && window.channels.instrument && window.channels.instrument.input), window.musicBus, window.masterBus);
    try { reverseCrash(ctx, destino, momentoPedido(ctx, cuandoPedido), Math.max(0.4, Number(segundos) || 1.4), destinoDePad ? FUERZA_DEL_REVERSE_DE_PAD : 1); return true; } catch (e) { window.RedDeFallos?.avisar(e, 'dispararReverseCrash'); return false; }
  }

  /**
   * El contexto en el que se sintetiza un disparo a demanda: el DEL DESTINO que trae quien dispara.
   * (2026-12-18, franja roja «cannot connect to an AudioNode belonging to a different audio context»:
   * la maquinaria de industrial pasa su bus, que sale del `audioCtx` del motor, y aquí se sintetizaba en
   * `window.audioCtx`; cuando no son el mismo —render offline, grafo reconstruido— la bocina y el klaxon
   * reventaban al conectarse y callaban.) Sin destino, el de siempre.
   */
  function contextoDelDisparo(destinoDePad) {
    return (destinoDePad && destinoDePad.context) || window.audioCtx;
  }

  /** El momento que pide quien dispara (reloj de audio), si aún no ha pasado; si no, ya. */
  function momentoPedido(ctx, cuandoPedido) {
    const ya = ctx.currentTime + 0.02;
    return Number.isFinite(cuandoPedido) && cuandoPedido > ya ? cuandoPedido : ya;
  }
  window.dispararReverseCrash = dispararReverseCrash;

  /**
   * Las firmas de género A DEMANDA (los pads del mando móvil, 2026-09-28): sirena, airhorn, zap
   * o reverse crash, cuando alguien las pide, por el mismo destino que las automáticas.
   * Respeta el interruptor global `GENRE_SIGNATURE_FX = false`. Devuelve si ha sonado.
   * Opciones (29-09, pads a tempo y en redoble): `cuando`, el momento en el reloj de audio (el
   * mando lo pone en su semicorchea), y `segundos`, cuánto dura (el redoble la ajusta al pulso).
   * Con `destino` (01-10: la cadena de pads del mando) suenan las firmas DE PAD, las gruesas, por
   * ese nodo; sin él, las de siempre por el bus de música.
   */
  function dispararFirmaDeGenero(nombre, opciones) {
    if (window.GENRE_SIGNATURE_FX === false) return false;
    const cuandoPedido = opciones ? Number(opciones.cuando) : NaN;
    const segundosPedidos = opciones && Number(opciones.segundos) > 0 ? Number(opciones.segundos) : null;
    const destinoDePad = opciones && opciones.destino ? opciones.destino : null;
    if (nombre === 'reverseCrash') return dispararReverseCrash(segundosPedidos || 1.4, cuandoPedido, destinoDePad);
    const ctx = contextoDelDisparo(destinoDePad);
    if (!ctx) return false;
    const destino = destinoDePad || window.busDelContexto(ctx, (window.channels && window.channels.instrument && window.channels.instrument.input), window.musicBus, window.masterBus);
    if (!destino) return false;
    const cuando = momentoPedido(ctx, cuandoPedido);
    try {
      // Por la cadena de pads suenan las firmas gruesas de firmas-de-pad.js, si están.
      // Las sirenas y campanas solo existen en su versión gruesa: suenan también sin la cadena de pads.
      const soloDePad = !['sirena', 'airhorn', 'zap'].includes(nombre);
      const dePad = (destinoDePad || soloDePad) && ensureGenreSignatureFx.dePad ? ensureGenreSignatureFx.dePad[nombre] : null;
      if (dePad) { dePad(ctx, destino, cuando, segundosPedidos); return true; }
      if (nombre === 'sirena') { sirena(ctx, destino, cuando, segundosPedidos || 1.8); return true; }
      if (nombre === 'airhorn') { airhorn(ctx, destino, cuando, segundosPedidos || 0.9); return true; }
      if (nombre === 'zap') { zap(ctx, destino, cuando); return true; }
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'firma de género a demanda');
    }
    return false;
  }
  // Se cuelga de ensureGenreSignatureFx (más abajo), como nodosYaSueltos: sin global nuevo.

  function stopGenreSignatureFx() {
    pararVinilo();
    ultimaFaseFx = null;
    ultimoCompasFx = -1;
  }

  window.ensureGenreSignatureFx = ensureGenreSignatureFx;
  window.stopGenreSignatureFx = stopGenreSignatureFx;
  // Colgado de la función que YA es global en vez de estrenar un `window.__…` para un
  // contador de diagnóstico: un global suelto es superficie de pisotón (check:globalsnuevos).
  ensureGenreSignatureFx.nodosYaSueltos = () => nodosYaSueltos;
  ensureGenreSignatureFx.aDemanda = dispararFirmaDeGenero;
  // Lo que firmas-de-pad.js comparte con este archivo, para no copiarlo.
  ensureGenreSignatureFx.utiles = { soltarNodos: soltarNodos, liberarAlTerminar: liberarAlTerminar, bufferDeRuido: bufferDeRuido, ganancia: ganancia };
})();
