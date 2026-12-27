/**
 * EL ROCE DE LAS CUERDAS — lo que suena en una guitarra de verdad además de las notas (2026-11-15)
 * ===============================================================================================
 * El usuario: «¿se podría imitar el roce de las cuerdas como en una guitarra de verdad?… y además usarlas de vez en
 * cuando en los géneros que lo admitan». Tres ruidos:
 *
 *   · PÚA: el «tic» del plástico contra la cuerda, al principio de cada nota, flojo; con la limpia es lo que separa
 *     una guitarra de un teclado con sonido de guitarra.
 *   · CHIRRIDO: el roce de los dedos por las cuerdas entorchadas al cambiar de acorde.
 *   · MANO: el golpe sordo de la mano que se apoya en las cuerdas y las apaga.
 *   GRABADOS (15-11, el usuario: «que funcione con el roce de verdad»): banco `ruidos-de-guitarra`, los «noises» de la
 *   Karoryfer Emily (CC0), la misma guitarra que suena en `guitar-electric`: los dedos (fingering), la púa que se posa
 *   (pickrest) y la mano que apaga (muted). Cada vez una toma al azar, un pelo desafinada. Mientras el banco carga,
 *   suena una síntesis de reserva (la primera versión: ruido filtrado).
 *   · RASPADO: la púa arrastrada a lo largo de las cuerdas graves, el «zzzhhh» que abre un riff. Grabado: banco
 *     `raspado-de-cuerda` (Karoryfer Growlybass, CC0); mientras carga, un ruido que baja de tono lo sustituye.
 *
 * Lo usan la guitarra del mando (src/mando/mando-guitarra.js: púa en cada cuerda, chirrido al cambiar de acorde y
 * raspado con el gesto horizontal) y, de vez en cuando, las canciones con guitarra (`disparar`, más abajo).
 *
 * EN LAS CANCIONES (`disparar`, cada paso, desde run-sequencer-step.js como el taller de industrial):
 *   · CUÁNDO: en PARTE_DE_CANCIONES de las canciones de los géneros de TABLA_DE_GENEROS (sembrado por canción: la misma
 *     canción, la misma decisión), y solo si en ese compás suena DE VERDAD una guitarra grabada: se mira el registro de
 *     disparos de muestras (window.__sampleTriggerLog), que ya trae las notas de este paso cuando llega aquí. Así no
 *     hace falta saber qué pista es la guitarra (en jazz `guitar_lead` es una trompeta): manda el banco que sonó.
 *   · CHIRRIDO: cuando cambia el acorde (la raíz por compás del clip de esa guitarra, `__chordRootPerBar`, o la de la
 *     banda), justo antes de la primera nota de guitarra del compás nuevo, con la probabilidad del género.
 *   · RASPADO: en los géneros saturados (rock, metal, punk…), en el último tiempo antes de una sección fuerte (el
 *     pico, o el groove tras la intro o el break), si la guitarra venía sonando. Pasa por una saturación propia: una
 *     púa raspando una guitarra enchufada a un ampli con ganancia.
 *   Knob: window.ROCE_DE_GUITARRA = false lo apaga en las canciones. Para probarlo en todas: RoceDeGuitarra.forzar(true);
 *   forzar('todo'), además, en cada ocasión (las sondas).
 * Todo entra por el `destino` que se le da: la pedalera de la guitarra, si la hay, para que el roce también se
 * distorsione, como pasa con una guitarra enchufada.
 * Namespace único: window.RoceDeGuitarra.
 */
(function () {
  'use strict';

  const BANCO = 'raspado-de-cuerda';
  const RUIDOS = 'ruidos-de-guitarra';
  // Las tomas (ruidos-de-guitarra-manifest.json): 36-39 los dedos, 40-44 la púa, 45-56 la mano.
  const TOMAS = { dedos: [36, 37, 38, 39], pua: [40, 41, 42, 43, 44], mano: [45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56] };
  // Niveles de las grabadas (normalizadas: los dedos a −6 dBFS, la púa y la mano a −3): frente a una cuerda de la
  // guitarra del mando (~0,35 de pico), los dedos unos 10 dB por debajo, la púa 20 y la mano a la par de un golpe.
  const NIVEL_GRABADO = { dedos: 0.22, pua: 0.05, mano: 0.4 };
  const CORTE_GRABADO_S = { pua: 0.08 };
  // Las tomas (raspado-de-cuerda-manifest.json): 36-39 los largos (0,8-1,1 s), 41 y 43 medianos, 44-51 los cortos.
  const RASPADOS_LARGOS = [36, 37, 38, 39, 41, 43];
  const RASPADOS_CORTOS = [40, 42, 44, 45, 46, 47, 48, 49, 50, 51];
  const NIVEL_DE_LA_PUA = 0.05;
  const NIVEL_DEL_CHIRRIDO = 0.07;
  const NIVEL_DEL_RASPADO = 0.55;
  const ENTRE_PEDIDOS_DEL_BANCO_S = 4;

  const ruidoPorContexto = new WeakMap();
  const cuenta = { puas: 0, chirridos: 0, raspados: 0, raspadosGrabados: 0, manos: 0, puasGrabadas: 0, chirridosGrabados: 0, manosGrabadas: 0 };
  const ultimoPedido = new Map();   // banco → hora del último pedido, en el reloj de audio (el motor no lee relojes de pared)

  function ruidoBlanco(ctx) {
    let buffer = ruidoPorContexto.get(ctx);
    if (!buffer) {
      buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const muestras = buffer.getChannelData(0);
      for (let indice = 0; indice < muestras.length; indice += 1) muestras[indice] = Math.random() * 2 - 1;
      ruidoPorContexto.set(ctx, buffer);
    }
    return buffer;
  }

  /** Una ráfaga de ruido que empieza en `cuando` y dura `segundos`, desde un punto al azar del buffer. */
  function rafaga(ctx, cuando, segundos) {
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruidoBlanco(ctx);
    fuente.start(cuando, Math.random() * 0.6);
    fuente.stop(cuando + segundos + 0.02);
    return fuente;
  }

  function soltarCuandoAcabe(fuente, nodos) {
    fuente.onended = () => {
      for (const nodo of nodos) {
        try { nodo.disconnect(); } catch (error) { window.RedDeFallos?.anotar?.(error, 'roce de guitarra ya suelto'); }
      }
    };
  }

  const alAzar = (desde, hasta) => desde + Math.random() * (hasta - desde);
  const acotar = (valor) => Math.max(0, Math.min(1, Number.isFinite(Number(valor)) ? Number(valor) : 0.7));

  /** Una toma grabada de los ruidos (`clase`: dedos, pua o mano). Devuelve false si el banco aún no está. */
  function ruidoGrabado(ctx, destino, cuando, clase, fuerza) {
    if (!bancoListo(ctx.currentTime, RUIDOS)) return false;
    const lista = TOMAS[clase];
    const buffer = bufferDe(RUIDOS, lista[Math.floor(Math.random() * lista.length)]);
    if (!buffer) return false;
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.playbackRate.value = alAzar(0.94, 1.08);
    const nivel = ctx.createGain();
    const pico = NIVEL_GRABADO[clase] * (0.35 + 0.65 * acotar(fuerza));
    nivel.gain.setValueAtTime(pico, cuando);
    const corte = CORTE_GRABADO_S[clase];
    if (corte) {
      nivel.gain.setValueAtTime(pico, cuando + corte * 0.6);
      nivel.gain.linearRampToValueAtTime(0, cuando + corte);
    }
    fuente.connect(nivel).connect(destino);
    fuente.start(cuando);
    if (corte) fuente.stop(cuando + corte + 0.01);
    soltarCuandoAcabe(fuente, [fuente, nivel]);
    return true;
  }

  /** 🎸 El tic de la púa: la grabada o, mientras carga, 5 ms de ruido brillante. */
  function pua(ctx, destino, cuando, fuerza) {
    if (!ctx || !destino) return;
    cuenta.puas += 1;
    if (ruidoGrabado(ctx, destino, cuando, 'pua', fuerza)) { cuenta.puasGrabadas += 1; return; }
    const largo = 0.005;
    const fuente = rafaga(ctx, cuando, largo);
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = alAzar(3200, 5200);
    banda.Q.value = 1.2;
    const nivel = ctx.createGain();
    nivel.gain.setValueAtTime(0.0001, cuando);
    nivel.gain.exponentialRampToValueAtTime(Math.max(0.0002, NIVEL_DE_LA_PUA * acotar(fuerza)), cuando + 0.0008);
    nivel.gain.exponentialRampToValueAtTime(0.0001, cuando + largo);
    fuente.connect(banda).connect(nivel).connect(destino);
    soltarCuandoAcabe(fuente, [fuente, banda, nivel]);
  }

  /** 🤏 El roce de los dedos al cambiar de acorde: el grabado o, mientras carga, dos picos estrechos que suben. */
  function chirrido(ctx, destino, cuando, fuerza) {
    if (!ctx || !destino) return;
    cuenta.chirridos += 1;
    if (ruidoGrabado(ctx, destino, cuando, 'dedos', fuerza)) { cuenta.chirridosGrabados += 1; return; }
    const largo = alAzar(0.06, 0.13);
    const desde = alAzar(900, 1500);
    const hasta = desde * alAzar(1.8, 2.8);
    const fuente = rafaga(ctx, cuando, largo);
    const nivel = ctx.createGain();
    const pico = Math.max(0.0002, NIVEL_DEL_CHIRRIDO * acotar(fuerza) * alAzar(0.6, 1));
    nivel.gain.setValueAtTime(0.0001, cuando);
    nivel.gain.exponentialRampToValueAtTime(pico, cuando + largo * 0.3);
    nivel.gain.exponentialRampToValueAtTime(0.0001, cuando + largo);
    const nodos = [fuente, nivel];
    for (const [multiplicador, q, peso] of [[1, 14, 1], [2.02, 18, 0.45]]) {
      const banda = ctx.createBiquadFilter();
      banda.type = 'bandpass';
      banda.Q.value = q;
      banda.frequency.setValueAtTime(desde * multiplicador, cuando);
      banda.frequency.exponentialRampToValueAtTime(hasta * multiplicador, cuando + largo);
      const parte = ctx.createGain();
      parte.gain.value = peso * 6;   // un paso-banda tan estrecho deja pasar poco: se repone aquí
      fuente.connect(banda).connect(parte).connect(nivel);
      nodos.push(banda, parte);
    }
    nivel.connect(destino);
    soltarCuandoAcabe(fuente, nodos);
  }

  /** ✋ La mano que se apoya en las cuerdas y las apaga: el golpe sordo grabado o, mientras carga, uno sintetizado. */
  function mano(ctx, destino, cuando, fuerza) {
    if (!ctx || !destino) return;
    cuenta.manos += 1;
    if (ruidoGrabado(ctx, destino, cuando, 'mano', fuerza)) { cuenta.manosGrabadas += 1; return; }
    const largo = 0.05;
    const fuente = rafaga(ctx, cuando, largo);
    const grave = ctx.createBiquadFilter();
    grave.type = 'lowpass';
    grave.frequency.value = 700;
    const nivel = ctx.createGain();
    nivel.gain.setValueAtTime(Math.max(0.0002, 0.3 * acotar(fuerza)), cuando);
    nivel.gain.exponentialRampToValueAtTime(0.0001, cuando + largo);
    fuente.connect(grave).connect(nivel).connect(destino);
    soltarCuandoAcabe(fuente, [fuente, grave, nivel]);
  }

  /**
   * Pide el banco si falta: como mucho uno cada ENTRE_PEDIDOS_DEL_BANCO_S (`hora`, del reloj de audio), marcado como banco que suena para que pase
   * delante en la cola. No espera a que no haya otra precarga en vuelo: en una canción de rock siempre la hay, y así
   * el raspado no llegaba nunca (15-11, medido: sonaba siempre el sustituto).
   */
  function bancoListo(hora, banco = BANCO) {
    if (typeof window.isBankCached === 'function' && window.isBankCached(banco)) return true;
    const ahora = Number(hora);
    const anterior = ultimoPedido.has(banco) ? ultimoPedido.get(banco) : -Infinity;
    if (Number.isFinite(ahora) && Math.abs(ahora - anterior) > ENTRE_PEDIDOS_DEL_BANCO_S && typeof window.preloadInstrumentBanks === 'function') {
      ultimoPedido.set(banco, ahora);
      if (typeof window.marcarBancoQueSuena === 'function') window.marcarBancoQueSuena(banco);
      const carga = window.preloadInstrumentBanks([banco]);
      if (carga && carga.catch) carga.catch((error) => window.RedDeFallos?.anotar?.(error, 'el banco ' + banco + ' no cargó'));
    }
    return false;
  }

  function bufferDe(banco, midi) {
    if (typeof window.getCachedBankSampleMap !== 'function' || !window.PercusionDeMuestras) return null;
    const zonas = window.getCachedBankSampleMap(banco);
    if (!zonas || !zonas.length) return null;
    const zona = window.PercusionDeMuestras.zonaParaMidi(zonas, midi);
    return zona && (zona.buffer || (Array.isArray(zona.layers) && zona.layers[0] && zona.layers[0].buffer)) || null;
  }

  /** El sustituto mientras llega el banco: ruido rasposo que baja de tono, como la púa yendo hacia el mástil. */
  function raspadoSintetizado(ctx, destino, cuando, fuerza, largo) {
    const fuente = rafaga(ctx, cuando, largo);
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.Q.value = 3;
    banda.frequency.setValueAtTime(3200, cuando);
    banda.frequency.exponentialRampToValueAtTime(700, cuando + largo);
    const nivel = ctx.createGain();
    nivel.gain.setValueAtTime(0.0001, cuando);
    nivel.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.25 * fuerza), cuando + 0.03);
    nivel.gain.setTargetAtTime(0.0001, cuando + largo * 0.6, largo * 0.15);
    fuente.connect(banda).connect(nivel).connect(destino);
    soltarCuandoAcabe(fuente, [fuente, banda, nivel]);
  }

  /**
   * 🪒 El raspado de púa. `fuerza` 0..1 (más fuerte, más agudo y más rápido); `largo`: el raspado largo de entrada a
   * un riff, o uno corto (un «tchk»). Devuelve true si sonó grabado.
   */
  function raspado(ctx, destino, cuando, fuerza, largo) {
    if (!ctx || !destino) return false;
    const cuanto = acotar(fuerza);
    cuenta.raspados += 1;
    if (bancoListo(ctx.currentTime)) {
      const lista = largo ? RASPADOS_LARGOS : RASPADOS_CORTOS;
      const buffer = bufferDe(BANCO, lista[Math.floor(Math.random() * lista.length)]);
      if (buffer) {
        const fuente = ctx.createBufferSource();
        fuente.buffer = buffer;
        fuente.playbackRate.value = 0.85 + 0.45 * cuanto + alAzar(-0.04, 0.04);
        const nivel = ctx.createGain();
        nivel.gain.value = NIVEL_DEL_RASPADO * (0.4 + 0.6 * cuanto);
        fuente.connect(nivel).connect(destino);
        fuente.start(cuando);
        soltarCuandoAcabe(fuente, [fuente, nivel]);
        cuenta.raspadosGrabados += 1;
        return true;
      }
    }
    raspadoSintetizado(ctx, destino, cuando, cuanto, largo ? 0.7 : 0.22);
    return false;
  }

  // 🪒 EL RASPADO VIVO (2026-12-25, el usuario: «en cuanto rasgo ya se dispara el sonido y no tengo control sobre él…
  // que el roce vaya con el movimiento del dedo y se corte justo cuando lo levanto»). `raspado` es una grabación entera
  // que se lanza y acaba cuando ella quiere. Este suena MIENTRAS el dedo se mueve: el tramo de en medio de un raspado
  // largo (sin su ataque ni su cola) girando en bucle, y la velocidad del dedo le pone el volumen y lo rápido que pasa
  // la púa por el entorchado (más deprisa: más fuerte y más agudo). Sin banco, ruido por un filtro que hace lo mismo.
  // Devuelve { mover(velocidad 0..1), soltar() }; quien lo pide lo suelta (mando-guitarra.js).
  const NIVEL_DEL_RASPADO_VIVO = 0.5;
  const SEGUNDOS_AL_SOLTAR_EL_RASPADO = 0.012;   // se corta con el dedo, sin chasquido
  function raspadoVivo(ctx, destino) {
    if (!ctx || !destino) return null;
    const grabado = bancoListo(ctx.currentTime) ? bufferDe(BANCO, RASPADOS_LARGOS[Math.floor(Math.random() * RASPADOS_LARGOS.length)]) : null;
    const fuente = ctx.createBufferSource();
    fuente.buffer = grabado || ruidoBlanco(ctx);
    fuente.loop = true;
    const banda = ctx.createBiquadFilter();
    banda.type = grabado ? 'highpass' : 'bandpass';   // a la grabación solo se le quita el retumbe; el ruido necesita su banda
    banda.frequency.value = grabado ? 120 : 1200;
    banda.Q.value = grabado ? 0.7 : 3;
    const nivel = ctx.createGain();
    nivel.gain.value = 0;
    let arranque = Math.random() * 0.6;
    if (grabado) {
      fuente.loopStart = grabado.duration * 0.2;
      fuente.loopEnd = grabado.duration * 0.7;
      arranque = fuente.loopStart;
    }
    fuente.connect(banda).connect(nivel).connect(destino);
    fuente.start(ctx.currentTime, arranque);
    soltarCuandoAcabe(fuente, [fuente, banda, nivel]);
    cuenta.raspadosVivos = (cuenta.raspadosVivos || 0) + 1;
    let suelto = false;
    return {
      grabado: Boolean(grabado),
      mover(velocidad) {
        if (suelto) return;
        const cuanto = acotar(velocidad);
        const ahora = ctx.currentTime;
        // «Si rasgueo despacio hace como cortes, como a toquecillos» (25-12): a 0,6 de velocidad los golpes de la púa
        // contra el entorchado se separaban y se oían uno a uno, y el volumen saltaba a escalones con cada aviso del
        // móvil (uno cada 40 ms, con el vaivén de la red). La grabación ya no baja de 0,85 y el volumen se mueve en 60 ms.
        nivel.gain.setTargetAtTime((grabado ? NIVEL_DEL_RASPADO_VIVO : 0.22) * cuanto, ahora, 0.06);
        fuente.playbackRate.setTargetAtTime(grabado ? 0.85 + 0.55 * cuanto : 1, ahora, 0.08);
        if (!grabado) banda.frequency.setTargetAtTime(700 * (3600 / 700) ** cuanto, ahora, 0.03);
      },
      soltar() {
        if (suelto) return;
        suelto = true;
        const ahora = ctx.currentTime;
        nivel.gain.cancelScheduledValues(ahora);
        nivel.gain.setTargetAtTime(0, ahora, SEGUNDOS_AL_SOLTAR_EL_RASPADO);
        fuente.stop(ahora + SEGUNDOS_AL_SOLTAR_EL_RASPADO * 8);
      },
    };
  }

  // --- EN LAS CANCIONES ---------------------------------------------------------------------------------------------

  const ES_GUITARRA = /^guitar-(electric|acoustic|spanish|flamenca|classical)/;
  const PARTE_DE_CANCIONES = 0.7;
  // Por género: probabilidad de chirrido en cada cambio de acorde, de raspado en cada entrada a sección fuerte, y si
  // el raspado va saturado. Un género con guitarra grabada que no esté aquí usa POR_DEFECTO (chirridos, sin raspado).
  const TABLA_DE_GENEROS = {
    rock: { chirrido: 0.4, raspado: 0.6, saturado: true },
    hardrock: { chirrido: 0.35, raspado: 0.7, saturado: true },
    metal: { chirrido: 0.3, raspado: 0.8, saturado: true },
    punk: { chirrido: 0.3, raspado: 0.6, saturado: true },
    grunge: { chirrido: 0.45, raspado: 0.6, saturado: true },
    funkrock: { chirrido: 0.35, raspado: 0.4, saturado: true },
    techno: { chirrido: 0.15, raspado: 0.4, saturado: true },       // la guitarra metal invitada de los duros
    hardtechno: { chirrido: 0.15, raspado: 0.5, saturado: true },
    industrial: { chirrido: 0.15, raspado: 0.5, saturado: true },
    blues: { chirrido: 0.45, raspado: 0 },
    country: { chirrido: 0.4, raspado: 0 },
    flamenco: { chirrido: 0.45, raspado: 0 },
    acustico: { chirrido: 0.45, raspado: 0 },
    gypsyswing: { chirrido: 0.35, raspado: 0 },
    jazz: { chirrido: 0.35, raspado: 0 },
    bossanova: { chirrido: 0.35, raspado: 0 },
    lofi: { chirrido: 0.5, raspado: 0 },                           // el lo-fi vive de estos ruidos
  };
  const POR_DEFECTO = { chirrido: 0.25, raspado: 0 };
  const SECCIONES_FUERTES = /^(peak|groove)$/;
  const ANTES_DE_LA_NOTA_S = 0.04;

  let forzado = false;
  let decision = { clave: null, toca: false };
  const vivo = { raizAnterior: null, cambioPendiente: false, compasDelCambio: -1, ultimaGuitarra: -Infinity, raspadoEnCompas: -1 };
  const saturacionPorContexto = new WeakMap();
  const diagnostico = { ultimoMotivo: null, chirridosEnCanciones: 0, raspadosEnCanciones: 0 };

  const estadoVivo = () => window.state || {};
  const generoVivo = () => String(estadoVivo().autoComposerGenre || '').toLowerCase();
  const cancionViva = () => Math.abs(Math.round(Number(estadoVivo().autoComposerSongCounter) || 0));
  // Con forzar('todo') (las sondas), cada ocasión suena: el dado no deja una prueba sin raspado.
  const reglasDe = (genero) => {
    const reglas = TABLA_DE_GENEROS[genero] || POR_DEFECTO;
    return forzado === 'todo' ? Object.assign({}, reglas, { chirrido: 1, raspado: reglas.raspado > 0 ? 1 : 0 }) : reglas;
  };

  function dado(...partes) {
    const azar = window.Semillas && typeof window.Semillas.azar === 'function' ? window.Semillas.azar(generoVivo(), cancionViva(), 'roce:' + partes.join(':')) : null;
    return azar ? azar() : Math.random();
  }

  /** ¿Esta canción lleva roce? Sembrado: la misma canción decide siempre lo mismo. */
  function tocaEnEstaCancion() {
    const clave = generoVivo() + ':' + cancionViva() + ':' + forzado;
    if (decision.clave !== clave) decision = { clave, toca: forzado || dado('cancion') < PARTE_DE_CANCIONES };
    return decision.toca;
  }

  /** Las notas de guitarra grabada que el secuenciador acaba de disparar para ESTE paso (las trae el registro). */
  function guitarrasDelPaso(tiempo, segundosDelPaso) {
    const registro = window.__sampleTriggerLog;
    if (!Array.isArray(registro)) return [];
    const notas = [];
    for (let indice = registro.length - 1; indice >= 0 && indice >= registro.length - 48; indice -= 1) {
      const nota = registro[indice];
      const hora = Number(nota && nota.tiempoNota);
      if (!Number.isFinite(hora)) continue;
      if (hora < tiempo - 0.002) break;
      if (hora < tiempo + segundosDelPaso * 0.95 && ES_GUITARRA.test(String(nota.bank || ''))) notas.push(nota);
    }
    return notas;
  }

  /**
   * La raíz del acorde de este compás: la de la banda (los géneros de banda la publican para el compás que suena) o, si
   * no, la de su clip. Primero la banda: el `__chordRootPerBar` del clip solo cubre el tramo en que se compuso y se
   * repetía (medido en rock: el clip daba Mi Mi Fa# Fa# en bucle y la banda iba Mi Fa# Re# Si…).
   */
  function raizDelCompas(pista, compas, pasoAbsoluto) {
    const deLaBanda = Number(estadoVivo().autoComposerBandChordRoot);
    if (Number.isFinite(deLaBanda)) return ((deLaBanda % 12) + 12) % 12;
    try {
      const clip = typeof window.getActiveArrangementClipForTrack === 'function' ? window.getActiveArrangementClipForTrack(pista, pasoAbsoluto) : null;
      const midi = clip && typeof window.getMidiClip === 'function' ? window.getMidiClip(clip.midiClipId) : null;
      const raices = midi && midi.__chordRootPerBar;
      if (Array.isArray(raices) && raices.length) {
        const raiz = Number(raices[((compas - (Number(clip.startBar) || 0)) % raices.length + raices.length) % raices.length]);
        if (Number.isFinite(raiz)) return raiz % 12;
      }
    } catch (error) { window.RedDeFallos?.anotar?.(error, 'roce: la raíz del clip de la guitarra'); }
    return null;
  }

  /** Una saturación por contexto, al bus de música: el raspado de una guitarra enchufada a un ampli con ganancia. */
  function saturacion(ctx) {
    let entrada = saturacionPorContexto.get(ctx);
    if (entrada) return entrada;
    const destino = typeof window.busDelContexto === 'function' ? window.busDelContexto(ctx, window.musicBus, window.masterBus) : ctx.destination;
    entrada = ctx.createBiquadFilter();
    entrada.type = 'highpass';
    entrada.frequency.value = 150;
    const empuje = ctx.createGain();
    empuje.gain.value = 7;
    const curva = new Float32Array(2048);
    for (let indice = 0; indice < curva.length; indice += 1) curva[indice] = Math.tanh(3 * (indice / (curva.length - 1) * 2 - 1));
    const recorte = ctx.createWaveShaper();
    recorte.curve = curva;
    recorte.oversample = '2x';
    const pantalla = ctx.createBiquadFilter();
    pantalla.type = 'lowpass';
    pantalla.frequency.value = 4800;
    const nivel = ctx.createGain();
    nivel.gain.value = 0.3;
    entrada.connect(empuje).connect(recorte).connect(pantalla).connect(nivel).connect(destino);
    saturacionPorContexto.set(ctx, entrada);
    return entrada;
  }

  function busDeMusica(ctx) {
    return typeof window.busDelContexto === 'function' ? window.busDelContexto(ctx, window.musicBus, window.masterBus) : ctx.destination;
  }

  /**
   * Cada paso del secuenciador. `seqStep` el paso, `tiempo` su hora en el reloj de audio, `pasoAbsoluto` el paso desde
   * el principio (para el compás y el clip). Devuelve cuántos roces programó.
   */
  function disparar(seqStep, tiempo, pasoAbsoluto) {
    if (window.ROCE_DE_GUITARRA === false) return 0;
    const estado = estadoVivo();
    if (estado.__songFinalTacet || estado.playing === false) return 0;
    const ctx = typeof window.audioCtx !== 'undefined' && window.audioCtx ? window.audioCtx : null;
    if (!ctx || !tocaEnEstaCancion()) { diagnostico.ultimoMotivo = 'canción sin roce'; return 0; }
    const pasos = window.STEPS || 16;
    const absoluto = Number.isFinite(Number(pasoAbsoluto)) ? Number(pasoAbsoluto) : Number(seqStep) || 0;
    const paso = ((absoluto % pasos) + pasos) % pasos;
    const compas = Math.floor(absoluto / pasos);
    const segundosDelPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) || 0.125 : 0.125;
    const reglas = reglasDe(generoVivo());
    const notas = guitarrasDelPaso(tiempo, segundosDelPaso);
    let programados = 0;
    if (notas.length) {
      bancoListo(ctx.currentTime, RUIDOS);   // los dedos grabados, cargados antes del primer cambio de acorde
      if (reglas.raspado > 0) bancoListo(ctx.currentTime);   // y el raspado, antes de la primera entrada fuerte
      // El acorde se mira con la primera nota de guitarra de cada compás; si cambió, el chirrido va justo antes.
      if (compas !== vivo.compasDelCambio) {
        vivo.compasDelCambio = compas;
        const raiz = raizDelCompas(notas[0].track, compas, absoluto);
        const venia = tiempo - vivo.ultimaGuitarra < segundosDelPaso * pasos * 1.5;
        const cambia = raiz !== null && vivo.raizAnterior !== null && raiz !== vivo.raizAnterior;
        if (raiz !== null) vivo.raizAnterior = raiz;
        if (cambia && venia && dado('chirrido', compas) < reglas.chirrido) {
          const hora = Math.min(...notas.map((nota) => Number(nota.tiempoNota)));
          chirrido(ctx, busDeMusica(ctx), Math.max(ctx.currentTime, hora - ANTES_DE_LA_NOTA_S), 0.45 + dado('fuerza', compas) * 0.35);
          diagnostico.chirridosEnCanciones += 1;
          programados += 1;
        }
      }
      vivo.ultimaGuitarra = tiempo;
    }
    // El raspado: último tiempo antes de entrar en una sección fuerte, con la guitarra sonando hasta ahí.
    const seccion = String(estado.autoComposerMacroPhase || '').toLowerCase();
    const siguiente = String(estado.autoComposerNextMacroPhase || '').toLowerCase();
    const entraFuerte = siguiente !== seccion && SECCIONES_FUERTES.test(siguiente);
    const guitarraReciente = tiempo - vivo.ultimaGuitarra < segundosDelPaso * pasos;
    if (reglas.raspado > 0 && entraFuerte && paso === pasos - 4 && vivo.raspadoEnCompas !== compas && guitarraReciente) {
      vivo.raspadoEnCompas = compas;
      if (dado('raspado', compas) < reglas.raspado) {
        raspado(ctx, reglas.saturado ? saturacion(ctx) : busDeMusica(ctx), tiempo, 0.6 + dado('cuanto', compas) * 0.4, true);
        diagnostico.raspadosEnCanciones += 1;
        programados += 1;
      }
    }
    diagnostico.ultimoMotivo = programados ? 'roce programado' : (notas.length ? 'guitarra sin cambio' : 'sin guitarra en este paso');
    return programados;
  }

  window.RoceDeGuitarra = {
    pua,
    chirrido,
    raspado,
    raspadoVivo,
    disparar,
    mano,
    prepararBanco: (ctx) => {
      const hora = ctx ? ctx.currentTime : 0;
      return [bancoListo(hora), bancoListo(hora, RUIDOS)].every(Boolean);
    },
    ruidoBlanco,   // el búfer de ruido por contexto: también lo usan el pandero y el txistu del mando
    forzar: (valor) => { forzado = valor === 'todo' ? 'todo' : valor !== false; decision = { clave: null, toca: false }; },
    estado: () => Object.assign({ banco: typeof window.isBankCached === 'function' && window.isBankCached(BANCO), bancoDeRuidos: typeof window.isBankCached === 'function' && window.isBankCached(RUIDOS), cancionConRoce: tocaEnEstaCancion() }, cuenta, diagnostico),
    TABLA_DE_GENEROS,
  };
})();
