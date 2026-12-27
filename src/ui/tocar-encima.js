/**
 * TOCAR ENCIMA — la banda de Ravero entra a tempo y en el tono de un tema que suena (2026-10-08)
 * ============================================================================
 * «¿Y se puede probar desde el propio Ravero?». Suena un tema en otra pestaña (o por el micro: un vinilo,
 * una guitarra) y la banda toca encima:
 *
 *   1. ESCUCHAR · el botón 🎧 pide la pestaña con su audio (el diálogo de Chrome, como mando-captura.js) o,
 *      sin él, el micro, y recoge 12 s. El audio del tema NO pasa por Ravero: se oye desde su pestaña.
 *   2. MEDIR · OidoDelTema (src/audio/oido-del-tema.js): tempo y tonalidad. Medido en 145 renders del
 *      motor: tempo a ±4 % el 68 %, el 93 % contando el doble o la mitad — por eso la OCTAVA del tempo se
 *      elige con la franja de la cara que suena (un techno medido a 70 se toca a 140).
 *   3. SEGUIR · el tempo con el bloqueo de tempo prestado y con decimal (applyBpm exacto: 0,4 BPM de
 *      redondeo son 200 ms de desfase por minuto); el tempo que respira y el ritardando final, apagados
 *      mientras se sigue (moverían el tempo sin mirar el bloqueo — lo mismo hace el modo conjunto). La
 *      tónica con EnlaceDeCancion.imponerTono (la relativa si la escala de la cara es del otro modo), y se
 *      repone en cada canción nueva mientras se sigue (gancho tras el reroll). Si la tonalidad sale
 *      dudosa (claridad baja), no se impone: mejor la del género que una equivocada.
 *   4. ENCAJAR · la escucha sigue abierta: el compás se encaja solo y se corrige cada 2 s (ver «LA ESCUCHA,
 *      CONTINUA» abajo). El botón «el 1», pulsado en el primer tiempo del tema, elige otro 1 y calibra el
 *      retraso de la captura (descontando la latencia de salida de Ravero).
 * Al parar, todo vuelve como estaba. Namespace único: window.TocarEncima.
 *
 * LAS GRABACIONES DEL MANDO (08-10, «también estaría bien que pudiera seguir a las grabaciones que añado
 * yo»). Con «🎧 Seguir las grabaciones» encendido (panel del mando, o `seguir: true` desde el móvil), al
 * lanzar una grabación que no sea pad (mando-pistas.js) se mide ENTERA al instante —ya está descifrada:
 * sin los 12 s— y la banda la sigue mientras suena. Y sin «el 1»: OidoDelTema.primerUnoDe da dónde cae
 * su primer 1 (y un tempo afinado: ±0,04 BPM, 1 en ≤4 ms con clics sintéticos) y la grabación arranca
 * desplazada para que ese 1 caiga en el 1 de la banda. Lanzada grave/aguda, tempo y tono escalan con
 * ella; con «afinar», manda Ravero (la grabación se afina a él) y no se impone tono. Al acabar, se suelta.
 */
(function () {
  'use strict';

  const SEGUNDOS_ESCUCHANDO = 12;
  // EL ARRANQUE, MÁS CORTO (10-28, «le ha costado pillar el ritmo»): medido con la vara, la banda quedaba encajada a los
  // ~14 s de pulsar 🎧 (12 escuchando + el encaje) y el tempo se fijaba unos 12 s después. Ahora se prueba a los 6 s (si el
  // pulso no está claro todavía, se sigue escuchando hasta los 12 de siempre) y las primeras medidas van cada segundo.
  const SEGUNDOS_PARA_EMPEZAR = 6;
  // NO SE RINDE A LOS 12 s (mismo día, el usuario: «me dice que no oigo un pulso claro»): un tema que empieza con una
  // intro sin batería no tiene pulso en sus primeros 12 s, y la escucha se cerraba. Ahora sigue probando cada 2 s, con la
  // ventana de los últimos 12, hasta 30 s; solo entonces avisa (un discurso o algo sin ritmo sigue sin seguirse).
  const SEGUNDOS_MAXIMOS_SIN_PULSO = 30;
  const SEGUNDOS_ENTRE_INTENTOS = 2;
  const MEDIDAS_DE_ARRANQUE = 8;
  // Por debajo, la tonalidad es una moneda al aire. 0,05 a ojo el 08-10 y CALIBRADO el 09-10 con 39 renders con verdad
  // (perfiles de Albrecht, claridad contra la mejor tonalidad con otras notas): se impone en 25 y acierta la tónica en 18;
  // a 0,08 serían 21 y 16, a 0,02 31 y 22. Con los perfiles de antes eran 21 y 14.
  const CLARIDAD_MINIMA = 0.05;
  const SIN_TRATAR = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  const NOMBRES_EN_ESPANOL = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

  const SEGUNDOS_MEDIDOS_DE_UNA_GRABACION = 60;
  const SEGUNDOS_MINIMOS_DE_UNA_GRABACION = 8;   // un golpe de voz no tiene pulso que seguir
  // ¿HAY PULSO QUE SEGUIR? (08-10, «¿se puede aplicar a las pistas que añadimos desde el móvil?»: la carpeta tiene muchos
  // DISCURSOS, y con el interruptor encendido la banda habría seguido el «tempo» de una voz hablada). La confianza de
  // OidoDelTema.tempoDe (pico de la autocorrelación sobre su media) medida en los archivos del usuario: discursos de
  // 1,47 a 2,29; temas con ritmo de 2,64 a 7,13. Por debajo de 2,4 no se sigue: la grabación suena y la banda, a lo suyo.
  const CONFIANZA_MINIMA_DEL_PULSO = 2.4;
  const CLAVE_DE_LAS_GRABACIONES = 'ravero.tocarEncima.grabaciones';

  let escucha = null;     // { flujo, fuente, procesador, silencio, trozos, temporizador }
  let siguiendo = null;   // { bpm, tono, origen: 'tema' | 'grabacion', archivo }
  let sigueLasGrabacionesActivo = false;
  try { sigueLasGrabacionesActivo = window.localStorage.getItem(CLAVE_DE_LAS_GRABACIONES) === '1'; } catch (e) { sigueLasGrabacionesActivo = false; }

  // DOS PANTALLAS (08-10, «¿no lo has añadido a la pantalla simplificada?»): el panel del AutoDJ del Estudio y
  // la portada (simple-mode.js). Mismo botón, mismo «el 1», mismo estado en las dos. En la portada se esconde
  // con style.display: .sm-chip y .sm-sorpresa traen display propio y le ganan al atributo hidden.
  const BOTONES = ['tocarEncimaBtn', 'smTocarEncima'];
  const BOTONES_DEL_UNO = ['tocarEncimaUnoBtn', 'smTocarEncimaUno'];
  const elemento = (id) => document.getElementById(id);
  function mostrar(id, visible) {
    const el = elemento(id);
    if (!el) return;
    el.hidden = !visible;
    el.style.display = visible ? '' : 'none';
  }
  let ultimoAviso = '';
  function avisar(texto) {
    ultimoAviso = texto;
    for (const id of ['tocarEncimaEstado', 'smTocarEncimaEstado']) { const estado = elemento(id); if (estado) estado.textContent = texto; }
    mostrar('tocarEncimaPanel', Boolean(texto));
    mostrar('smTocarEncimaEstado', Boolean(texto));
  }
  function pintarBotones() {
    for (const id of BOTONES) { const boton = elemento(id); if (boton) boton.textContent = (escucha || siguiendo) ? '⏹ Dejar de seguir' : '🎧 Tocar encima'; }
    for (const id of BOTONES_DEL_UNO) mostrar(id, Boolean(siguiendo && siguiendo.origen === 'tema'));   // una grabación ya entra encajada
    // QUÉ TOCA LA BANDA, SOLO MIENTRAS SE TOCA ENCIMA (12-15, el usuario: «¿mejor oculto si no está activo?»): el
    // modo solo decide algo con un tema sonando. Apagado era un desplegable suelto sin efecto junto al botón. El
    // modo elegido se recuerda igual (tocar-encima-acompana.js, localStorage) y vuelve al encender.
    for (const id of ['tocarEncimaModo', 'smTocarEncimaModo']) mostrar(id, Boolean(escucha || siguiendo));
  }

  async function pedirAudio() {
    const dispositivos = navigator.mediaDevices;
    if (dispositivos && typeof dispositivos.getDisplayMedia === 'function') {
      let flujo = null;
      try {
        flujo = await dispositivos.getDisplayMedia({
          video: true, // Chrome no ofrece el diálogo sin vídeo; se tira en el acto
          audio: Object.assign({ suppressLocalAudioPlayback: false }, SIN_TRATAR),
          preferCurrentTab: false, selfBrowserSurface: 'exclude', systemAudio: 'include',
        });
      } catch (e) {
        return null; // cancelado en el diálogo
      }
      for (const pista of flujo.getVideoTracks()) pista.stop();
      if (flujo.getAudioTracks().length) return flujo;
      for (const pista of flujo.getTracks()) pista.stop();
      avisar('Esa pestaña llegó sin audio: al elegirla, marca «Compartir audio de la pestaña».');
      return null;
    }
    if (!dispositivos || typeof dispositivos.getUserMedia !== 'function') { avisar('Este navegador no deja escuchar audio.'); return null; }
    try { return await dispositivos.getUserMedia({ audio: SIN_TRATAR }); } catch (e) { avisar('Sin permiso para el micro.'); return null; }
  }

  // ── LA ESCUCHA, CONTINUA (08-10) ─────────────────────────────────────────────────────────────────────
  // La primera versión escuchaba 12 s y cerraba: el compás había que encajarlo con «el 1» y, si el tempo medido
  // se desviaba una décima, el desfase crecía sin que nadie lo viera. Ahora la escucha sigue abierta mientras se
  // toca encima: tras los 12 s el compás se encaja SOLO (el golpe que más pesa es el 1) y cada 2 s (eran 4 hasta el 10-28) se mide lo
  // último oído y se corrige — la fase de negra en negra (sin mover cuál es el 1) y el tempo si la deriva va
  // siempre hacia el mismo lado. «El 1» sigue ahí para elegir otro 1 y, de paso, CALIBRA el retraso de la
  // captura de este aparato (se guarda): lo que llega de la pestaña llega un poco después de sonar.
  // La captura va por un AudioWorklet porque sabe en qué instante del reloj de audio está cada muestra; el
  // procesador antiguo llega por el hilo principal con decenas de ms de vaivén (queda de respaldo).
  const SEGUNDOS_DE_CADA_MEDIDA = 8;
  // CADA 2 s, NO CADA 4 (2026-10-28, «se descuadra / llega tarde»): la deriva se corrige el doble de rápido, las secciones
  // del tema se notan hasta 2 s antes y un salto sospechoso se confirma (abajo) sin tardar más que antes. Los pesos que
  // promedian entre medidas se reescalan para que la memoria en SEGUNDOS sea la misma de siempre: 1 − √(1 − peso de antes).
  const SEGUNDOS_ENTRE_MEDIDAS = 2;
  const SEGUNDOS_GUARDADOS = 14;
  const CORRECCION_MAXIMA_S = 0.015;    // por medida, una vez encajado: no se oye como tropiezo
  const ERROR_PARA_ESPERAR_S = 0.08;    // la banda va claramente por delante: se espera de una vez
  const PESO_DE_CADA_MEDIDA = 0.163;    // el tempo nuevo entra poco a poco (0,3 cada 4 s): una medida rara no lo zarandea
  // UN SALTO GRANDE, CONFIRMADO (2026-10-28): una medida sola que se engancha a los contratiempos da un error de media negra
  // y, si salía positivo, la banda «esperaba» de golpe media negra — y se quedaba tocando a contratiempo hasta que otra
  // medida rara la devolviera: el «se descuadra». Un error de más de 0,3 negras (y el tempo de esa medida) solo se aplica si
  // la medida siguiente lo repite (±30 ms); si no, era la medida la que se equivocaba, no la banda. EN NEGRAS, NO 60 ms
  // (corregido el mismo 10-28 con una pestaña real del usuario): con 60 ms fijos, una banda que iba 50 ms por detrás veía
  // descartada media tanda de medidas por el ruido normal de cada una, sin corregir fase ni tempo, y se iba atrasando
  // más (−50 → −151 ms en un minuto, 15 de 30 medidas descartadas). El contratiempo da media negra; una deriva, mucho menos.
  const ERROR_SOSPECHOSO_EN_NEGRAS = 0.3;
  const ACUERDO_PARA_CONFIRMAR_S = 0.03;
  // TRES medidas, no dos (mismo día): saliendo de un break de tech house dos medidas seguidas se engancharon al mismo contratiempo
  // (−225 ms, media negra) y pasaron por confirmadas. Con medidas cada 2 s, tres son 6 s: un desfase de verdad espera poco.
  const MEDIDAS_PARA_CONFIRMAR_UN_SALTO = 3;
  // EL TEMPO, FIJO (10-28, «¿se podría mejorar más?»): casi todo tema va a tempo constante, pero cada medida de 8 s da el
  // suyo con ruido (con una pestaña real a 177: de 173 a 178) y la banda lo iba persiguiendo, ±1 BPM arriba y abajo, y la
  // fase detrás. Cuando las últimas medidas aceptadas coinciden (±0,8 % de su mediana), el tempo se FIJA en esa mediana y
  // ya solo se corrige la fase. Lo que la fase tenga que corregir siempre hacia el mismo lado es tempo mal fijado: cada
  // 10 medidas se recorta por esa deriva. Si el tema cambia de tempo de verdad (4 medidas seguidas a más de un 1,5 % y del
  // mismo lado), se suelta y se vuelve a perseguir.
  const MEDIDAS_PARA_FIJAR_EL_TEMPO = 6;
  const ACUERDO_PARA_FIJAR = 0.008;
  const MEDIDAS_PARA_RECORTAR = 10;
  const DERIVA_MINIMA_PARA_RECORTAR = 0.0005;   // fracción de tiempo (0,05 %): menos es ruido
  const MEDIDAS_PARA_SOLTAR = 4;
  const CAIDA_DEL_GRAVE_SIN_PULSO_DB = 8;   // ver SIN PULSO, LA BANDA LLEVA EL COMPÁS en encajar
  const DESVIO_PARA_SOLTAR = 0.015;
  const CLAVE_DE_LA_CALIBRACION = 'ravero.tocarEncima.calibracion';
  const CODIGO_DE_LA_CAPTURA = `class CapturaDelTema extends AudioWorkletProcessor {
    constructor() {
      super(); this.trozo = new Float32Array(2048); this.lado = new Float32Array(2048); this.lleno = 0; this.inicio = 0; this.terminado = false;
      this.port.onmessage = (evento) => { if (evento.data === 'fin') this.terminado = true; };
    }
    process(entradas) {
      if (this.terminado) return false;   // devolver true lo mantenía vivo para siempre en el hilo de audio
      const entrada = entradas[0];
      if (!entrada || !entrada.length) return true;
      const canales = entrada.length;
      for (let i = 0; i < entrada[0].length; i += 1) {
        if (this.lleno === 0) this.inicio = currentFrame + i;
        let suma = 0;
        for (let canal = 0; canal < canales; canal += 1) suma += entrada[canal][i];
        this.trozo[this.lleno] = suma / canales;
        this.lado[this.lleno] = canales > 1 ? (entrada[0][i] - entrada[1][i]) / 2 : 0;   // el lateral: la voz, al centro, se cancela
        this.lleno += 1;
        if (this.lleno === this.trozo.length) {
          this.port.postMessage({ inicio: this.inicio, muestras: this.trozo, lado: this.lado }, [this.trozo.buffer, this.lado.buffer]);
          this.trozo = new Float32Array(2048); this.lado = new Float32Array(2048);
          this.lleno = 0;
        }
      }
      return true;
    }
  }
  registerProcessor('ravero-captura-del-tema', CapturaDelTema);`;
  let moduloDeCaptura = null;   // { contexto, promesa }
  let calibracion = 0;
  try { calibracion = Number(window.localStorage.getItem(CLAVE_DE_LA_CALIBRACION)) || 0; } catch (e) { calibracion = 0; }

  async function nodoDeCaptura(contexto) {
    if (!contexto.audioWorklet || typeof AudioWorkletNode !== 'function') return null;
    try {
      if (!moduloDeCaptura || moduloDeCaptura.contexto !== contexto) {
        const direccion = URL.createObjectURL(new Blob([CODIGO_DE_LA_CAPTURA], { type: 'application/javascript' }));
        moduloDeCaptura = { contexto, promesa: contexto.audioWorklet.addModule(direccion) };
      }
      await moduloDeCaptura.promesa;
      return new AudioWorkletNode(contexto, 'ravero-captura-del-tema', { numberOfOutputs: 1, outputChannelCount: [1] });
    } catch (e) {
      console.warn('[TocarEncima] sin worklet de captura: se usa el procesador antiguo (menos preciso al encajar)', e);
      return null;
    }
  }

  async function empezarAEscuchar() {
    const contexto = window.audioCtx;
    if (!contexto || contexto.state !== 'running' || !(window.state && window.state.playing)) {
      avisar('Primero dale a ▶ para que Ravero suene; luego, 🎧.');
      return;
    }
    const flujo = await pedirAudio();
    if (flujo) await escucharFlujo(flujo);
  }

  /** Escucha un MediaStream (la pestaña, el micro… o uno de prueba) y, a los 12 s, toca encima de él. */
  async function escucharFlujo(flujo) {
    const contexto = window.audioCtx;
    if (escucha) dejarDeEscuchar();
    const fuente = contexto.createMediaStreamSource(flujo);
    const silencio = contexto.createGain();
    silencio.gain.value = 0;   // la captura necesita salida para correr; el tema no suena por aquí
    const trozos = [];         // { inicio: segundos del reloj de audio, muestras }
    const guardar = (inicio, muestras, lado) => {
      trozos.push({ inicio, muestras, lado: lado || null });
      while (trozos.length > 1 && trozos[trozos.length - 1].inicio - trozos[0].inicio > SEGUNDOS_GUARDADOS) trozos.shift();
    };
    let captura = await nodoDeCaptura(contexto);
    if (captura) {
      captura.port.onmessage = (evento) => guardar(evento.data.inicio / contexto.sampleRate, evento.data.muestras, evento.data.lado);
    } else {
      captura = contexto.createScriptProcessor(4096, 1, 1);
      captura.onaudioprocess = (evento) => {
        const muestras = new Float32Array(evento.inputBuffer.getChannelData(0));
        guardar(contexto.currentTime - muestras.length / contexto.sampleRate, muestras);
      };
    }
    fuente.connect(captura);
    captura.connect(silencio);
    silencio.connect(contexto.destination);
    for (const pista of flujo.getAudioTracks()) pista.addEventListener('ended', () => { dejarDeEscuchar(); if (siguiendo && siguiendo.origen === 'tema') dejarDeSeguir(); avisar(''); });
    let llevamos = 0;
    let intentando = false;
    avisar(`Escuchando… ${SEGUNDOS_PARA_EMPEZAR} s`);
    const cuentaAtras = setInterval(() => {
      llevamos += 1;
      if (intentando) return;
      const ultimoIntento = llevamos >= SEGUNDOS_MAXIMOS_SIN_PULSO;
      if (llevamos < SEGUNDOS_PARA_EMPEZAR) { avisar(`Escuchando… ${SEGUNDOS_PARA_EMPEZAR - llevamos} s`); return; }
      if (!ultimoIntento && (llevamos - SEGUNDOS_PARA_EMPEZAR) % SEGUNDOS_ENTRE_INTENTOS !== 0) return;
      const ventana = ventanaReciente(SEGUNDOS_ESCUCHANDO);
      if (!ventana) {
        if (!ultimoIntento) return;
        clearInterval(cuentaAtras);
        avisar('No ha llegado audio. ¿Compartiste el audio de la pestaña?'); dejarDeEscuchar(); return;
      }
      intentando = true;
      avisar('Escuchado: midiendo tempo y tono…');
      seguir(ventana.muestras, contexto.sampleRate, { puedeEsperar: !ultimoIntento })
        .then((empezado) => {
          intentando = false;
          if (!empezado) {   // aún no está claro: se sigue escuchando (hasta SEGUNDOS_MAXIMOS_SIN_PULSO)
            if (escucha) avisar(`Aún no oigo un pulso claro: sigo escuchando… (${SEGUNDOS_MAXIMOS_SIN_PULSO - llevamos} s)`);
            return null;
          }
          clearInterval(cuentaAtras);
          if (!siguiendo || !escucha) return null;
          return encajar(true).then(() => programarLaMedida());
        })
        .catch((e) => { intentando = false; clearInterval(cuentaAtras); window.RedDeFallos?.avisar(e, 'TocarEncima: medir'); avisar('No se pudo medir el tema.'); });
    }, 1000);
    escucha = { flujo, fuente, captura, silencio, trozos, cuentaAtras, vigilante: null, frecuencia: contexto.sampleRate };
    pintarBotones();
  }

  /** La medida siguiente: cada segundo en el arranque, cada SEGUNDOS_ENTRE_MEDIDAS después. Si el compás aún no se
   *  encajó (a los 6 s puede no haber 8 pulsos que medir), la siguiente vuelve a intentar el encaje entero. */
  function programarLaMedida() {
    if (!siguiendo || !escucha) return;
    const espera = (siguiendo.medidasHechas || 0) < MEDIDAS_DE_ARRANQUE ? 1000 : SEGUNDOS_ENTRE_MEDIDAS * 1000;
    escucha.vigilante = setTimeout(() => {
      encajar(!siguiendo.encajado)
        .catch((e) => window.RedDeFallos?.avisar(e, 'TocarEncima: encajar'))
        .then(() => programarLaMedida());
    }, espera);
  }

  /** Los últimos `segundos` capturados, seguidos, con el instante (reloj de audio) de su primera muestra. */
  function ventanaReciente(segundos, minimoSegundos = 4) {
    if (!escucha || !escucha.trozos.length) return null;
    const trozos = escucha.trozos;
    const final = trozos[trozos.length - 1];
    const desde = final.inicio + final.muestras.length / escucha.frecuencia - segundos;
    const elegidos = trozos.filter((trozo) => trozo.inicio + trozo.muestras.length / escucha.frecuencia > desde);
    const total = elegidos.reduce((suma, trozo) => suma + trozo.muestras.length, 0);
    if (total < escucha.frecuencia * minimoSegundos) return null;
    const muestras = new Float32Array(total);
    let posicion = 0;
    const lado = elegidos.every((trozo) => trozo.lado) ? new Float32Array(total) : null;
    for (const trozo of elegidos) { muestras.set(trozo.muestras, posicion); if (lado) lado.set(trozo.lado, posicion); posicion += trozo.muestras.length; }
    return { muestras, lado, inicio: elegidos[0].inicio };
  }

  function dejarDeEscuchar() {
    if (!escucha) return;
    clearInterval(escucha.cuentaAtras);
    clearTimeout(escucha.vigilante);
    try { escucha.fuente.disconnect(); escucha.captura.disconnect(); escucha.silencio.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'TocarEncima: desconectar la escucha'); }
    // El worklet se apaga de verdad (con process() devolviendo true seguía vivo, con sus 14 s de muestras en la mano).
    if (escucha.captura.port) { escucha.captura.port.postMessage('fin'); escucha.captura.port.onmessage = null; } else escucha.captura.onaudioprocess = null;
    for (const pista of escucha.flujo.getTracks()) pista.stop();
    escucha = null;
    pintarBotones();
  }

  /** Dónde está la banda (en pasos, con decimales) en el instante `segundos` del reloj de audio. */
  function pasoDeLaBandaEn(segundos) {
    const st = window.state;
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    const proximo = Number(st && st.nextNoteTime);
    const pasoAbsoluto = Number(st && st.playbackStepCounter);
    if (!(duracionPaso > 0) || !Number.isFinite(proximo) || !Number.isFinite(pasoAbsoluto)) return null;
    return { paso: pasoAbsoluto + (segundos - proximo) / duracionPaso, duracionPaso };
  }

  /** ¿Esta ventana del tema va sin pulso (break sin batería, o sin su grave)? Si sí, solo cuenta para secciones y tono. */
  function ventanaSinPulso(ventana) {
    const oido = window.OidoDelTema;
    // SIN PULSO, LA BANDA LLEVA EL COMPÁS (10-28, con la pestaña del usuario): en el break de un tema —sin batería— la
    // rejilla de la ventana no significa nada y la banda la tomaba por buena: el desfase saltaba −313 / +14 / −141 ms y el
    // tempo fijo se recortaba solo. Con la confianza del pulso de la ventana por debajo de la que pide seguir un tema (la
    // misma que separa un discurso de un tema), esta medida no toca fase, tempo, acordes ni balanceo: la banda sigue sola
    // a su tempo. Sí cuenta para las secciones (que se note el break) y para el tono.
    // Y SIN SU GRAVE (un tech house de festival: su break tiene palmas y sinte de sobra para la confianza, pero sin bombo la
    // rejilla se engancha a ellos y el desfase bailaba 265 ms): una ventana con 8 dB menos de grave que lo habitual del
    // propio tema tampoco corrige. Relativo, para que un tema que nunca tuvo graves (un violín) se siga corrigiendo.
    const pulso = oido.tempoDe(ventana.muestras, escucha.frecuencia);   // la envolvente ya está en la caché
    const grave = oido.gravesDe(ventana.muestras, escucha.frecuencia);
    const sinSuGrave = grave && Number.isFinite(siguiendo.graveHabitualDb) && grave.proporcionDb < siguiendo.graveHabitualDb - CAIDA_DEL_GRAVE_SIN_PULSO_DB;
    if (grave && !sinSuGrave) siguiendo.graveHabitualDb = Number.isFinite(siguiendo.graveHabitualDb) ? siguiendo.graveHabitualDb + 0.2 * (grave.proporcionDb - siguiendo.graveHabitualDb) : grave.proporcionDb;
    if (sinSuGrave || (pulso && pulso.confianza < CONFIANZA_MINIMA_DEL_PULSO)) {
      siguiendo.medidasSinPulso = (siguiendo.medidasSinPulso || 0) + 1;
      siguiendo.saltoPendiente = null;
      if (window.TOCAR_ENCIMA_SECCIONES !== false) apuntarEnergia(ventana);
      if (window.TOCAR_ENCIMA_MODULA !== false) vigilarElTono(ventana, false);
      return true;
    }
    return false;
  }

  /** El balanceo y el hueco para la voz (tocar-encima-groove.js), con la rejilla de esta medida; avisa si cambia. */
  function medirElBalanceo(ventana, rejilla, inicial) {
    const groove = TocarEncima.groove;
    if (!groove) return;
    const antes = groove.describir();
    groove.medir(ventana.muestras, escucha.frecuencia, rejilla.segundos, rejilla.bpm);
    const ahora = groove.describir();
    if (!inicial && ahora && ahora !== antes) avisar(`Siguiendo: ${Math.round(siguiendo.bpm * 10) / 10} BPM · ${textoDelTono(siguiendo.tono)} · la banda toca ${ahora}, como el tema`);
  }

  /** La mediana del error de esta medida y de las dos anteriores (ya descontado lo que se movió desde entonces). */
  function medianaDelError(errorS) {
    siguiendo.erroresRecientes = (siguiendo.erroresRecientes || []).concat(errorS).slice(-3);
    const ordenados = siguiendo.erroresRecientes.slice().sort((a, b) => a - b);
    return ordenados[Math.floor(ordenados.length / 2)];
  }

  /** ¿Un error de fase grande que la medida anterior no repite? (ver UN SALTO GRANDE, CONFIRMADO). Cuenta las descartadas. */
  function saltoSinConfirmar(errorS, negraDelTema) {
    const sospechoso = Math.abs(errorS) > ERROR_SOSPECHOSO_EN_NEGRAS * negraDelTema;
    const pendiente = siguiendo.saltoPendiente;
    const repite = sospechoso && pendiente && Math.abs(pendiente.error - errorS) <= ACUERDO_PARA_CONFIRMAR_S;
    // Recordado también tras aplicarlo: un desfase que sigue se sigue corrigiendo.
    siguiendo.saltoPendiente = sospechoso ? { error: errorS, veces: repite ? pendiente.veces + 1 : 1 } : null;
    const confirmado = repite && siguiendo.saltoPendiente.veces >= MEDIDAS_PARA_CONFIRMAR_UN_SALTO;
    if (sospechoso && !confirmado) siguiendo.medidasDescartadas = (siguiendo.medidasDescartadas || 0) + 1;
    return sospechoso && !confirmado;
  }

  /**
   * Mide lo último oído y encaja la banda. `inicial`: el compás entero (el 1 del tema = el 1 de la banda);
   * si no, solo la negra más cercana (el 1 no se mueve) y, si la deriva repite sentido, el tempo.
   */
  async function encajar(inicial) {
    const oido = window.OidoDelTema;
    const st = window.state;
    if (!oido || !st || st.playing !== true || !siguiendo || siguiendo.origen !== 'tema' || !escucha) return;
    const ventana = ventanaReciente(inicial ? SEGUNDOS_ESCUCHANDO : SEGUNDOS_DE_CADA_MEDIDA);
    if (!ventana || siguiendo.midiendo) return;   // con medidas cada 2 s, que una lenta no se solape con la siguiente
    siguiendo.midiendo = true;
    try { await oido.prepararPorPartes(ventana.muestras, escucha.frecuencia); } finally { if (siguiendo) siguiendo.midiendo = false; }
    if (!siguiendo || !escucha || siguiendo.origen !== 'tema') return;
    // PARAR Y DAR A PLAY (revisión 10-09): play pone la cuenta de pasos a 0. El 1 hay que volver a encajarlo (no solo la
    // negra) y lo apuntado por número de compás ya no corresponde.
    const pasoAhora = Number(st.playbackStepCounter) || 0;
    if (Number.isFinite(siguiendo.ultimoPaso) && pasoAhora < siguiendo.ultimoPaso - (Number(window.STEPS) || 16)) {
      inicial = true;
      siguiendo.acordes.clear();
      siguiendo.energias.clear();
      siguiendo.ciclo = null;
    }
    siguiendo.ultimoPaso = pasoAhora;
    const rejilla = oido.primerUnoDe(ventana.muestras, escucha.frecuencia, siguiendo.bpm);
    if (!rejilla) return;
    siguiendo.medidasHechas = (siguiendo.medidasHechas || 0) + 1;
    if (!inicial && ventanaSinPulso(ventana)) return;
    // EL TEMPO, DE LA REJILLA (que viene afinada, ±0,05 BPM con clics): suavizado. La primera versión lo deducía
    // de cómo cambiaba el desfase entre medidas y amplificaba el ruido de cada una — medido con un tema sintético
    // a 123,4: la banda oscilaba entre 122,1 y 124,5 y el desfase entre −85 y +51 ms.
    const bpmDeLaRejilla = rejilla.bpm;
    // La fase, en el ÚLTIMO golpe (o 1) de la ventana: medirla en el primero era extrapolar la banda 8 s atrás.
    const negraDelTema = 60 / bpmDeLaRejilla;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const pasosPorNegra = pasosPorCompas / 4;
    const unidadDelTema = inicial ? 4 * negraDelTema : negraDelTema;
    const finDeLaVentana = ventana.inicio + ventana.muestras.length / escucha.frecuencia;
    const primerUno = ventana.inicio + rejilla.segundos + calibracion;
    const referencia = primerUno + Math.max(0, Math.floor((finDeLaVentana - 0.1 - primerUno) / unidadDelTema)) * unidadDelTema;
    const banda = pasoDeLaBandaEn(referencia);
    if (!banda) return;
    const unidad = inicial ? pasosPorCompas : pasosPorNegra;
    const posicion = banda.paso / unidad;
    const errorS = (posicion - Math.round(posicion)) * unidad * banda.duracionPaso;   // + = la banda va por delante
    if (!inicial && saltoSinConfirmar(errorS, negraDelTema)) return;   // ni fase, ni tempo, ni acordes de esta medida: puede estar a contratiempo
    // Solo una rejilla ACEPTADA es la referencia («el 1» calibra contra ella).
    siguiendo.ultimaRejilla = { uno: referencia - calibracion, negra: negraDelTema };
    if (!seguirElTempo(bpmDeLaRejilla, inicial)) {
      const bpmNuevo = inicial ? bpmDeLaRejilla : siguiendo.bpm + PESO_DE_CADA_MEDIDA * (bpmDeLaRejilla - siguiendo.bpm);
      if (Math.abs(bpmNuevo - siguiendo.bpm) > 0.02) { siguiendo.bpm = bpmNuevo; imponerTempo(); }
    }
    // LA MEDIANA DE LAS TRES ÚLTIMAS (10-28, con la pestaña del usuario: un tema de batería poco marcada daba −83, −61, +8,
    // +55 ms en medidas seguidas, y la banda obedecía a cada una —15 ms a un lado, 15 al otro: un vaivén—; y un +117 suelto
    // la hacía esperar 117 ms de golpe). Se corrige con la mediana de la medida y las dos anteriores, puestas al día con lo
    // que ya se movió. Una deriva de verdad se corrige igual, una medida más tarde.
    const errorUsado = inicial ? errorS : medianaDelError(errorS);
    const mover = inicial
      ? (errorS >= 0 ? errorS : pasosPorCompas * banda.duracionPaso + errorS)   // siempre esperando
      : (errorUsado > ERROR_PARA_ESPERAR_S ? errorUsado : Math.max(-CORRECCION_MAXIMA_S, Math.min(CORRECCION_MAXIMA_S, errorUsado)));
    siguiendo.erroresRecientes = inicial ? [] : siguiendo.erroresRecientes.map((error) => error - mover);
    if (siguiendo.tempoFijo && !inicial && Math.abs(mover) <= CORRECCION_MAXIMA_S) recortarElTempoFijo(mover, ventana.inicio);
    st.nextNoteTime = Number(st.nextNoteTime) + mover;
    if (inicial) siguiendo.encajado = true;
    if (window.TOCAR_ENCIMA_ACORDES !== false) apuntarAcordes(ventana);
    if (window.TOCAR_ENCIMA_SECCIONES !== false) apuntarEnergia(ventana);
    if (window.TOCAR_ENCIMA_MODULA !== false) vigilarElTono(ventana, inicial);
    medirElBalanceo(ventana, rejilla, inicial);
    if (inicial) {
      avisar(`Siguiendo: ${Math.round(siguiendo.bpm * 10) / 10} BPM · ${textoDelTono(siguiendo.tono)} · si el 1 cae mal, pulsa «el 1»`);
    }
  }

  /**
   * El tempo fijo (ver EL TEMPO, FIJO arriba). Devuelve true si el tempo está fijado y esta medida NO lo mueve (la llamada
   * se encarga entonces de todo); false para seguir persiguiéndolo como siempre.
   */
  function seguirElTempo(bpmDeLaRejilla, inicial) {
    if (inicial) { siguiendo.bpmsOidos = []; siguiendo.tempoFijo = null; return false; }
    siguiendo.bpmsOidos = (siguiendo.bpmsOidos || []).concat(bpmDeLaRejilla).slice(-MEDIDAS_PARA_FIJAR_EL_TEMPO * 2);
    const ultimas = siguiendo.bpmsOidos.slice(-MEDIDAS_PARA_FIJAR_EL_TEMPO);
    if (siguiendo.tempoFijo) {
      const fuera = siguiendo.bpmsOidos.slice(-MEDIDAS_PARA_SOLTAR).map((bpm) => bpm / siguiendo.tempoFijo - 1);
      const cambio = fuera.length === MEDIDAS_PARA_SOLTAR && (fuera.every((desvio) => desvio > DESVIO_PARA_SOLTAR) || fuera.every((desvio) => desvio < -DESVIO_PARA_SOLTAR));
      if (!cambio) return true;
      siguiendo.tempoFijo = null;   // el tema cambió de tempo: a perseguirlo otra vez
      siguiendo.bpmsOidos = siguiendo.bpmsOidos.slice(-MEDIDAS_PARA_SOLTAR);
      return false;
    }
    if (ultimas.length < MEDIDAS_PARA_FIJAR_EL_TEMPO) return false;
    const mediana = ultimas.slice().sort((a, b) => a - b)[Math.floor(ultimas.length / 2)];
    if (!ultimas.every((bpm) => Math.abs(bpm / mediana - 1) <= ACUERDO_PARA_FIJAR)) return false;
    siguiendo.tempoFijo = mediana;
    siguiendo.deriva = { suma: 0, medidas: 0, desde: null };
    siguiendo.bpm = mediana;
    imponerTempo();
    return true;
  }

  /** Lo que la fase corrige siempre hacia el mismo lado es tempo mal fijado: cada 10 medidas, se recorta por ello. */
  function recortarElTempoFijo(mover, instante) {
    const deriva = siguiendo.deriva;
    if (deriva.desde === null) deriva.desde = instante;
    deriva.suma += mover;
    deriva.medidas += 1;
    if (deriva.medidas < MEDIDAS_PARA_RECORTAR || !(instante > deriva.desde)) return;
    // + = la banda iba por delante (se la hizo esperar): va rápida.
    const fraccion = deriva.suma / (instante - deriva.desde);
    if (Math.abs(fraccion) >= DERIVA_MINIMA_PARA_RECORTAR) {
      siguiendo.tempoFijo *= 1 - fraccion;
      siguiendo.bpm = siguiendo.tempoFijo;
      imponerTempo();
    }
    siguiendo.deriva = { suma: 0, medidas: 0, desde: instante };
  }

  // ── LOS ACORDES DEL TEMA (08-10, fase 3: que la banda se adapte mientras escucha) ───────────────────────────
  // Con tempo y tono la banda ya no choca de entrada, pero sus acordes eran suyos: si el tema pasaba de La menor a
  // Fa, la banda seguía en La menor. Ahora cada medida apunta el acorde de cada compás oído (OidoDelTema.
  // acordesPorCompas) en el compás de la BANDA donde cayó, y la banda los toca por los mismos ganchos con los que
  // el modo conjunto le dicta los acordes de otro Ravero (src/core/alineacion-externa.js, fuente 'tema').
  // La banda compone por DELANTE (siembra compases que aún no han sonado), así que lo oído no basta: se busca el
  // CICLO del tema (casi todo repite 4 u 8 compases) y el acorde de un compás futuro es el de hace un ciclo. Sin
  // ciclo claro, no se dicta nada y la banda decide como siempre (mejor sus acordes que unos inventados).
  // Mientras se sigue, el plan tonal tampoco viaja (casaTonal = la tónica impuesta). Knob: TOCAR_ENCIMA_ACORDES.
  // PRUDENCIA CON MÚSICA REAL (08-10, «los acordes chocan» con YouTube): con lo sintético los márgenes van de 0,2 a 0,35;
  // por debajo de 0,08 dos tríadas casi empatan y ese compás no se apunta. Si lo dudoso es solo mayor/menor (la tercera,
  // lo que más choca), se dicta raíz y quinta SIN tercera: no puede chocar en lo que no se sabe. Sin ciclo claro (80 %),
  // nada: la banda toca lo suyo en la tonalidad del tema.
  const MARGEN_MINIMO_DEL_ACORDE = 0.08;
  const MARGEN_MINIMO_DE_LA_TERCERA = 0.05;
  const COMPASES_RECORDADOS = 64;
  const CICLOS_POSIBLES = [4, 8, 2, 16, 1];
  const ACIERTO_MINIMO_DEL_CICLO = 0.8;
  const clase = (nota) => ((Math.round(nota) % 12) + 12) % 12;

  /**
   * Los COMPASES DE LA BANDA dentro de lo oído (revisión 10-09): se trocea por donde empiezan los compases de la banda,
   * no por el 1 que adivina cada medida —que puede cambiar de una a otra, o no ser el que eligió «el 1»— y que dejaba
   * los acordes a medio compás. Lo oído va `calibracion` por detrás de la banda. Devuelve { uno (s desde el principio
   * de la ventana), compasDelUno (número de compás de la banda), bpm (el de la banda) } o null.
   */
  function compasesDeLaBandaEn(ventana) {
    const banda = pasoDeLaBandaEn(ventana.inicio + calibracion);
    if (!banda) return null;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const pasoDelUno = Math.ceil(banda.paso / pasosPorCompas) * pasosPorCompas;
    return { uno: (pasoDelUno - banda.paso) * banda.duracionPaso, compasDelUno: pasoDelUno / pasosPorCompas, bpm: 15 / banda.duracionPaso };
  }

  function apuntarAcordes(ventana) {
    const oido = window.OidoDelTema;
    if (!siguiendo || !escucha || !oido || typeof oido.acordesPorCompas !== 'function') return;
    const compases = compasesDeLaBandaEn(ventana);
    if (!compases) return;
    const acordes = typeof oido.acordesPorCompasConLado === 'function'
      ? oido.acordesPorCompasConLado(ventana.muestras, ventana.lado, escucha.frecuencia, compases.uno, compases.bpm, MARGEN_MINIMO_DEL_ACORDE)
      : oido.acordesPorCompas(ventana.muestras, escucha.frecuencia, compases.uno, compases.bpm);
    acordes.forEach((acorde, indice) => {
      if (!acorde || acorde.margen < MARGEN_MINIMO_DEL_ACORDE) return;
      siguiendo.acordes.set(compases.compasDelUno + indice, { raiz: acorde.raiz, menor: acorde.menor, terceraSegura: acorde.margenDeCalidad >= MARGEN_MINIMO_DE_LA_TERCERA });
    });
    while (siguiendo.acordes.size > COMPASES_RECORDADOS) siguiendo.acordes.delete(siguiendo.acordes.keys().next().value);
    siguiendo.ciclo = cicloDelTema();
  }

  /** El ciclo (en compases) que mejor explica lo oído: el acorde de cada compás = el de un ciclo antes. */
  function cicloDelTema() {
    const acordes = siguiendo.acordes;
    let mejor = null;
    for (const ciclo of CICLOS_POSIBLES) {
      let parejas = 0;
      let iguales = 0;
      for (const [compas, acorde] of acordes) {
        const antes = acordes.get(compas - ciclo);
        if (!antes) continue;
        parejas += 1;
        if (antes.raiz === acorde.raiz && (antes.menor === acorde.menor || antes.terceraSegura === false || acorde.terceraSegura === false)) iguales += 1;
      }
      // Con pocos datos un ciclo largo «acierta» por casualidad: al menos tres parejas.
      if (parejas >= 3 && iguales / parejas >= ACIERTO_MINIMO_DEL_CICLO && (!mejor || iguales / parejas > mejor.acierto + 0.05)) mejor = { ciclo, acierto: iguales / parejas };
    }
    return mejor ? mejor.ciclo : null;
  }

  /** El acorde del tema en un compás de la banda: el oído, o el de hace uno o varios ciclos. */
  function acordePrevisto(compas) {
    if (window.TOCAR_ENCIMA_ACORDES === false || !siguiendo || !siguiendo.acordes) return null;
    const redondo = Math.round(Number(compas));
    if (siguiendo.acordes.has(redondo)) return siguiendo.acordes.get(redondo);
    if (!siguiendo.ciclo) return null;
    for (let vueltas = 1; vueltas <= 8; vueltas += 1) {
      const antes = siguiendo.acordes.get(redondo - vueltas * siguiendo.ciclo);
      if (antes) return antes;
    }
    return null;
  }

  // ── LA ENERGÍA Y LAS SECCIONES DEL TEMA (08-10) ────────────────────────────────────────────────────────────
  // En src/ui/tocar-encima-secciones.js desde el 10-28 (con el golpe de energía al momento y la frontera que viene).
  function apuntarEnergia(ventana) {
    if (!siguiendo || !escucha) return;
    TocarEncima.secciones?.apuntar?.(ventana.muestras, escucha.frecuencia, compasesDeLaBandaEn(ventana));
  }

  /** La fase de la banda en un compás según la energía del tema (o undefined: decide la banda). */
  function faseDelTema(compas) { return TocarEncima.secciones ? TocarEncima.secciones.faseEn(compas) : undefined; }

  // ── EL TONO QUE CAMBIA (09-10) ────────────────────────────────────────────────────────────────────────────────────
  // El tono se medía UNA vez, en los 12 s primeros: si el tema modulaba (el último estribillo un tono arriba, un puente en
  // otra tonalidad), los acordes la seguían compás a compás pero la escala de la banda —la melodía, los arpegios, el plan
  // tonal— se quedaba en la vieja. Ahora cada medida (cada 2 s) suma su croma —ya calculado para el compás: no cuesta
  // nada— a uno ACUMULADO (memoria de ~16 s) y, si otra tonalidad le gana a la que suena por un margen claro en
  // MEDIDAS_PARA_MODULAR medidas seguidas (~12 s), la banda cambia de tono. Tan prudente porque el detector baila entre
  // la tónica y su quinta (la vara, 09-10: 10 de 18 fallos a la quinta) y un acorde largo de dominante no es modular.
  // La relativa cuenta como el MISMO tono (mismas notas; imponerTono ya elige la que pega con la escala de la cara).
  // Si al principio el tono salió dudoso, aquí se impone en cuanto quede claro. Knob: TOCAR_ENCIMA_MODULA = false.
  // Reescalados el 10-28 a medidas cada 2 s (eran 0,25 y 3 cada 4 s): la misma memoria y los mismos ~12 s para modular.
  const PESO_DEL_CROMA_NUEVO = 0.134;
  const MARGEN_PARA_MODULAR = 0.1;
  const MEDIDAS_PARA_MODULAR = 6;
  const casaDeLasNotas = (tono) => (tono.menor ? (tono.tonica + 3) % 12 : tono.tonica);   // La menor y Do mayor: la misma

  function vigilarElTono(ventana, inicial) {
    const oido = window.OidoDelTema;
    if (!siguiendo || siguiendo.origen !== 'tema' || !oido || typeof oido.tonalidadDelCroma !== 'function') return;
    const medida = oido.tonalidadDe(ventana.muestras, escucha.frecuencia);   // el croma ya está en la caché (prepararPorPartes)
    if (!medida) return;
    anotarAfinacion(medida);
    const anterior = inicial ? null : siguiendo.cromaAcumulado;
    siguiendo.cromaAcumulado = anterior ? anterior.map((valor, clase) => valor + PESO_DEL_CROMA_NUEVO * (medida.croma[clase] - valor)) : medida.croma.slice();
    if (inicial) { siguiendo.candidatoDeTono = null; return; }
    const acumulada = oido.tonalidadDelCroma({ medio: siguiendo.cromaAcumulado });
    const actual = siguiendo.tono;
    const esLaMisma = actual && casaDeLasNotas(acumulada) === casaDeLasNotas(actual);
    // La que suena, en su forma que más se parezca (la relativa es la misma tonalidad).
    const parecidoDeLaActual = actual ? Math.max(acumulada.parecidoDe(actual.tonica, actual.menor),
      acumulada.parecidoDe(actual.menor ? (actual.tonica + 3) % 12 : (actual.tonica + 9) % 12, !actual.menor)) : -Infinity;
    const gana = !esLaMisma && acumulada.claridad >= CLARIDAD_MINIMA
      && (!actual || acumulada.parecidoDe(acumulada.tonica, acumulada.menor) - parecidoDeLaActual >= MARGEN_PARA_MODULAR);
    if (!gana) { siguiendo.candidatoDeTono = null; return; }
    const candidato = siguiendo.candidatoDeTono;
    siguiendo.candidatoDeTono = candidato && casaDeLasNotas(candidato) === casaDeLasNotas(acumulada)
      ? { ...candidato, veces: candidato.veces + 1 } : { tonica: acumulada.tonica, menor: acumulada.menor, veces: 1 };
    if (siguiendo.candidatoDeTono.veces < MEDIDAS_PARA_MODULAR) return;
    const nuevo = { tonica: acumulada.tonica, menor: acumulada.menor };
    siguiendo.candidatoDeTono = null;
    siguiendo.tono = nuevo;
    if (actual) siguiendo.cambiosDeTono = (siguiendo.cambiosDeTono || 0) + 1;
    siguiendo.historiaDelTono = (siguiendo.historiaDelTono || []).concat(`${actual ? textoDelTono(actual) : 'dudoso'} → ${textoDelTono(nuevo)}`);
    const raiz = window.EnlaceDeCancion?.imponerTono?.(nuevo);
    if (Number.isFinite(raiz)) siguiendo.raizImpuesta = raiz;
    avisar(actual ? `El tema cambió a ${textoDelTono(nuevo)}: la banda también.` : `Tono claro ya: ${textoDelTono(nuevo)}.`);
  }

  function tonicaDeAqui() {
    const st = window.state || {};
    const raiz = Number(st.autoComposerPhraseRoot);
    return Number.isFinite(raiz) ? raiz + (Number(st.autoComposerKeyShift) || 0) : null;
  }

  /** La fuente 'tema' de AlineacionExterna: mismos métodos y formatos que la del modo conjunto. */
  const fuenteDelTema = {
    acordeEn(compas) {
      const acorde = acordePrevisto(compas);
      if (!acorde) return undefined;
      const raiz = 60 + (acorde.raiz > 6 ? acorde.raiz - 12 : acorde.raiz);
      // Sin tercera segura: raíz, quinta y octava (no puede equivocarse de mayor o menor).
      return acorde.terceraSegura === false ? [raiz, raiz + 7, raiz + 12] : [raiz, raiz + (acorde.menor ? 3 : 4), raiz + 7];
    },
    raizEn(compas, cerca) {
      const acorde = acordePrevisto(compas);
      if (!acorde || !Number.isFinite(cerca)) return undefined;
      return cerca + clase(acorde.raiz - clase(cerca) + 6) - 6;
    },
    ajustarRaices(compasDeInicio, raices, tonica) {
      if (!Array.isArray(raices)) return;
      for (let i = 0; i < raices.length; i += 1) {
        const raiz = fuenteDelTema.raizEn(compasDeInicio + i, Number.isFinite(raices[i]) ? raices[i] : tonica);
        if (Number.isFinite(raiz)) raices[i] = raiz;
      }
    },
    offsetEn(compas) {
      const acorde = acordePrevisto(compas);
      const tonica = tonicaDeAqui();
      if (!acorde || tonica === null) return undefined;
      const salto = clase(acorde.raiz - tonica);
      return salto > 6 ? salto - 12 : salto;
    },
    /** ¿Clip escrito con otras raíces que las del tema? En GRADOS (el reconciliador transpone por la tónica). */
    clipDesalineado(clip) {
      const midiClip = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      const raices = midiClip && Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
      const tonica = tonicaDeAqui();
      if (!raices || tonica === null) return false;
      const tonicaDelClip = Number.isFinite(Number(clip.__genRoot)) ? Number(clip.__genRoot) : tonica;
      const inicio = Number(clip.startBar) || 0;
      for (let i = 0; i < raices.length; i += 1) {
        const acorde = acordePrevisto(inicio + i);
        if (acorde && Number.isFinite(Number(raices[i])) && clase(raices[i] - tonicaDelClip) !== clase(acorde.raiz - tonica)) return true;
      }
      return false;
    },
    faseEn(compas) { return faseDelTema(compas); },
    casaTonal() {
      if (!siguiendo || !Number.isFinite(siguiendo.raizImpuesta)) return undefined;
      const actual = Number((window.state || {}).autoComposerPhraseRoot);
      if (!Number.isFinite(actual)) return undefined;
      const salto = clase(siguiendo.raizImpuesta - actual);
      return actual + (salto > 6 ? salto - 12 : salto);
    },
  };

  /** El tempo medido a la octava (×½, ×1, ×2) que cae en la franja de la cara que suena. */
  function tempoEnLaOctavaDeLaCara(bpmMedido) {
    const st = window.state || {};
    const accesor = window.rangoTempoDelGenero;
    const receta = typeof window.getActiveSongRecipe === 'function' ? window.getActiveSongRecipe() : null;
    const rango = (accesor && typeof accesor.deLaReceta === 'function' && receta) ? accesor.deLaReceta(st.autoComposerGenre, receta)
      : (typeof accesor === 'function' ? accesor(st.autoComposerGenre) : null);
    const candidatos = [bpmMedido, bpmMedido * 2, bpmMedido / 2].filter((bpm) => bpm >= 60 && bpm <= 200);
    if (!rango || !Number.isFinite(rango.min) || !candidatos.length) return candidatos[0] || bpmMedido;
    const centro = (rango.min + rango.max) / 2;
    return candidatos.reduce((mejor, bpm) => (Math.abs(bpm - centro) < Math.abs(mejor - centro) ? bpm : mejor));
  }

  function empezarASeguir(bpm, tono, origen, archivo) {
    window.MargenDeSalida?.anotarDirecto();
    siguiendo = { bpm, tono, origen, archivo: archivo || null, acordes: new Map(), energias: new Map(), ciclo: null, raizImpuesta: null, saltoPendiente: null };
    TocarEncima.groove?.soltar?.();   // el balanceo y el hueco de lo que se siguiera antes
    TocarEncima.secciones?.soltar?.();
    imponer();
    // La fuente 'tema' vale para la pestaña y para las grabaciones: sin acordes ni energía apuntados no dicta nada.
    if (window.TOCAR_ENCIMA_ACORDES !== false || window.TOCAR_ENCIMA_SECCIONES !== false) window.AlineacionExterna?.registrar?.('tema', fuenteDelTema);
    // Con una pestaña (un tema completo), la banda acompaña: sin bombo, bajo ni solista (tocar-encima-acompana.js).
    if (origen === 'tema') TocarEncima.acompanamiento?.empezar?.();
    pintarBotones();
  }

  // LA BANDA AFINA CON EL TEMA (2026-11-06, el usuario: «a veces parece que desafina bastante lo de tocar encima»).
  // OidoDelTema ya medía cuánto se aparta el tema de La 440, pero solo para leer el croma: la banda seguía a 440. Medido
  // con este mismo oído en 12 s de temas reales: un Texas shuffle +37 c, un blues del desierto −33, un dancehall digital −33. Calibrado
  // desplazando 31 temas ±cents con ffmpeg: con confianza ≥ 0,035 el error es ≤ 13 c (casi siempre ≤ 8); por debajo
  // (samples a alturas distintas, ruido: hip-hop de muestras, trap, acid de Chicago) erra 18-65 c y no se aplica. Se suaviza entre
  // medidas para que un deslizamiento o un vibrato no la mueva. Lo lee trigger-one-shot sumado a los cents del maqam.
  const CONFIANZA_MINIMA_DE_AFINACION = 0.035;
  const PESO_DE_LA_AFINACION_NUEVA = 0.25;
  function anotarAfinacion(tonalidad, centsDeMas = 0) {
    if (!siguiendo || !tonalidad || !(tonalidad.afinacionConfianza >= CONFIANZA_MINIMA_DE_AFINACION)) return;
    const previa = siguiendo.afinacionCents;
    // El desvío se mide en ±50 c: un tema a +48 puede leerse −52. Se desenvuelve hacia la medida anterior.
    let medida = Number(tonalidad.afinacionCents) + centsDeMas;
    if (Number.isFinite(previa)) medida += 100 * Math.round((previa - medida) / 100);
    siguiendo.afinacionCents = Number.isFinite(previa) ? previa + PESO_DE_LA_AFINACION_NUEVA * (medida - previa) : medida;
  }
  const centsDeAfinacion = () => (siguiendo && Number.isFinite(siguiendo.afinacionCents) ? Math.max(-100, Math.min(100, siguiendo.afinacionCents)) : 0);

  const textoDelTono = (tono) => (tono ? `${NOMBRES_EN_ESPANOL[tono.tonica]}${tono.menor ? ' menor' : ' mayor'}` : 'tono dudoso (sigue el del estilo)');

  /** Mide lo escuchado y empieza a seguir. Devuelve true si empezó; con `opciones.puedeEsperar`, false sin rendirse
   *  (a los 6 s el pulso puede no estar claro aún: se sigue escuchando). */
  async function seguir(muestras, frecuencia, opciones) {
    const oido = window.OidoDelTema;
    if (oido && typeof oido.prepararPorPartes === 'function') await oido.prepararPorPartes(muestras, frecuencia);   // sin bloquear el planificador
    if (!escucha) return false;   // se dejó de escuchar (botón, o se cortó el compartir) mientras se medía
    const tempo = oido ? oido.tempoDe(muestras, frecuencia) : null;
    const tonalidad = oido ? oido.tonalidadDe(muestras, frecuencia) : null;
    if (!tempo || !window.state || tempo.confianza < CONFIANZA_MINIMA_DEL_PULSO) {
      if (opciones && opciones.puedeEsperar) return false;
      dejarDeEscuchar();
      avisar('No oigo un pulso claro (¿una voz hablada, algo sin ritmo?): la banda sigue a lo suyo.');
      return false;
    }
    const bpm = tempoEnLaOctavaDeLaCara(tempo.bpm);
    const tonoClaro = tonalidad && tonalidad.claridad >= CLARIDAD_MINIMA ? tonalidad : null;
    empezarASeguir(bpm, tonoClaro, 'tema');
    anotarAfinacion(tonalidad);
    avisar(`Siguiendo: ${Math.round(bpm * 10) / 10} BPM · ${textoDelTono(tonoClaro)}. Encajando el compás…`);
    return true;
  }

  function sigueLasGrabaciones() { return sigueLasGrabacionesActivo; }
  function alternarGrabaciones() {
    sigueLasGrabacionesActivo = !sigueLasGrabacionesActivo;
    try { window.localStorage.setItem(CLAVE_DE_LAS_GRABACIONES, sigueLasGrabacionesActivo ? '1' : '0'); } catch (e) { console.warn('[TocarEncima] sin almacén: el interruptor vale solo para esta sesión', e); }
    return sigueLasGrabacionesActivo;
  }

  /**
   * Una grabación del mando a punto de sonar (AudioBuffer ya descifrado). `tasa`: la velocidad a la que se
   * lanza (grave/aguda); `sinTono`: con «afinar» manda Ravero. Impone tempo y tono y resuelve
   * { bpm, unoSegundos } —dónde cae su primer 1, en segundos de reproducción— o null si no hay pulso.
   * Asíncrona: el análisis cede el hilo (~0,6 s en tramos de ≤30 ms para 30 s de audio).
   */
  async function seguirGrabacion(buffer, archivo, opciones) {
    const oido = window.OidoDelTema;
    if (!oido || !buffer || !window.state || buffer.duration < SEGUNDOS_MINIMOS_DE_UNA_GRABACION) return null;
    // Con una pestaña siguiéndose, manda la pestaña: la grabación suena encima y no se sigue (revisión 10-09: seguirla
    // dejaba los mutes de la pestaña puestos y, al acabar, soltaba también la pestaña).
    if (siguiendo && siguiendo.origen === 'tema') return null;
    const tasa = Number(opciones && opciones.tasa) || 1;
    const largo = Math.min(buffer.length, Math.round(SEGUNDOS_MEDIDOS_DE_UNA_GRABACION * buffer.sampleRate));
    const muestras = new Float32Array(largo);
    for (let canal = 0; canal < buffer.numberOfChannels; canal += 1) {
      const datos = buffer.getChannelData(canal);
      for (let i = 0; i < largo; i += 1) muestras[i] += datos[i] / buffer.numberOfChannels;
    }
    const lado = buffer.numberOfChannels > 1 ? new Float32Array(largo) : null;
    if (lado) { const izquierda = buffer.getChannelData(0); const derecha = buffer.getChannelData(1); for (let i = 0; i < largo; i += 1) lado[i] = (izquierda[i] - derecha[i]) / 2; }
    if (typeof oido.prepararPorPartes === 'function') await oido.prepararPorPartes(muestras, buffer.sampleRate);   // sin bloquear el planificador
    const tempo = oido.tempoDe(muestras, buffer.sampleRate);
    if (!tempo || tempo.confianza < CONFIANZA_MINIMA_DEL_PULSO) return null;   // sin pulso claro (una voz hablada): no se sigue
    const uno = oido.primerUnoDe(muestras, buffer.sampleRate, tempo.bpm);
    const bpmDeLaGrabacion = (uno ? uno.bpm : tempo.bpm) * tasa;
    const tonalidad = (opciones && opciones.sinTono) ? null : oido.tonalidadDe(muestras, buffer.sampleRate);
    let tono = tonalidad && tonalidad.claridad >= CLARIDAD_MINIMA ? { tonica: tonalidad.tonica, menor: tonalidad.menor } : null;
    if (tono && tasa !== 1) tono = { tonica: (((tono.tonica + Math.round(12 * Math.log2(tasa))) % 12) + 12) % 12, menor: tono.menor };
    const bpm = tempoEnLaOctavaDeLaCara(bpmDeLaGrabacion);
    // SUS ACORDES, DE GOLPE (08-10): la grabación está entera, no hace falta oírla para saberlos. Compás a compás
    // desde su primer 1, transpuestos si se lanza grave/aguda; se anclan a los compases de la banda cuando
    // mando-pistas sabe dónde caerá ese 1 (anclarGrabacion). Con «afinar» o robot manda Ravero: no se dictan.
    const semitonos = Math.round(12 * Math.log2(tasa));
    const acordesDeLaGrabacion = (opciones && opciones.sinTono) || !uno || window.TOCAR_ENCIMA_ACORDES === false ? []
      : (oido.acordesPorCompasConLado ? oido.acordesPorCompasConLado(muestras, lado, buffer.sampleRate, uno.segundos, uno.bpm, MARGEN_MINIMO_DEL_ACORDE)
        : oido.acordesPorCompas(muestras, buffer.sampleRate, uno.segundos, uno.bpm))
        .map((acorde) => (acorde && acorde.margen >= MARGEN_MINIMO_DEL_ACORDE
          ? { raiz: clase(acorde.raiz + semitonos), menor: acorde.menor, terceraSegura: acorde.margenDeCalidad >= MARGEN_MINIMO_DE_LA_TERCERA } : null));
    const energiasDeLaGrabacion = !uno || window.TOCAR_ENCIMA_SECCIONES === false ? []
      : oido.energiaPorCompas(muestras, buffer.sampleRate, uno.segundos, uno.bpm).map((compasDeLaGrabacion) => compasDeLaGrabacion.energia);
    empezarASeguir(bpm, tono, 'grabacion', archivo);
    // Lanzada a otra velocidad, la grabación se mueve también lo que la tasa no redondea al semitono (1,05 = +84 c: +1 st y −16 c).
    anotarAfinacion(tonalidad, 1200 * Math.log2(tasa) - 100 * semitonos);
    // FICHA DEL LANZAMIENTO (10-09, revisión): relanzar la misma grabación paraba la vieja y su final llegaba DESPUÉS
    // de que la nueva ya se siguiera — mismo nombre, así que la soltaba. Solo suelta quien trae la ficha vigente.
    siguiendo.ficha = opciones && opciones.ficha ? opciones.ficha : null;
    siguiendo.acordesDeLaGrabacion = acordesDeLaGrabacion;
    siguiendo.energiasDeLaGrabacion = energiasDeLaGrabacion;
    // Compases de la banda por compás de la grabación: 2 si su tempo se dobló para caer en la cara, ½ si se partió.
    siguiendo.compasesPorCompasDeLaGrabacion = Math.pow(2, Math.round(Math.log2(bpm / bpmDeLaGrabacion)));
    // Su balanceo y dónde canta, de una vez (está entera). El tempo de la banda en el tiempo del buffer: sin la tasa.
    if (uno) TocarEncima.groove?.medirGrabacion?.(muestras, buffer.sampleRate, uno.segundos, bpm / tasa);
    avisar(`Siguiendo la grabación «${String(archivo || '').slice(0, 40)}»: ${Math.round(bpm * 10) / 10} BPM · ${opciones && opciones.sinTono ? 'tono de Ravero (afinada)' : textoDelTono(tono)}.`);
    // En segundos DEL BUFFER (sin la tasa): el bucle de mando-pistas los usa para dar vueltas de compases enteros.
    return {
      bpm: Math.round(bpm * 100) / 100,
      unoSegundos: uno ? Math.round((uno.segundos / tasa) * 1000) / 1000 : null,
      unoEnElBuffer: uno ? uno.segundos : null,
      compasEnElBuffer: uno ? (4 * 60) / uno.bpm : null,
    };
  }

  /**
   * La grabación seguida tendrá su primer 1 en el instante `segundosDelUno` (reloj de audio), que es un 1 de la
   * banda: sus acordes quedan apuntados compás a compás desde ahí, y se busca su ciclo para lo que venga después.
   */
  function anclarGrabacion(archivo, segundosDelUno) {
    if (!siguiendo || siguiendo.origen !== 'grabacion' || siguiendo.archivo !== archivo) return;
    const banda = pasoDeLaBandaEn(Number(segundosDelUno));
    if (!banda) return;
    const compasDelUno = Math.round(banda.paso / (Number(window.STEPS) || 16));
    const factor = siguiendo.compasesPorCompasDeLaGrabacion || 1;
    // Cada compás de la grabación, en los de la banda que ocupa (dos si su tempo se dobló; el primero de cada dos si se partió).
    const anclar = (lista) => {
      const anclados = new Map();
      lista.forEach((valor, indice) => {
        if (valor === null || valor === undefined) return;
        if (factor >= 1) for (let parte = 0; parte < factor; parte += 1) anclados.set(compasDelUno + indice * factor + parte, valor);
        else if (indice % Math.round(1 / factor) === 0) anclados.set(compasDelUno + indice * factor, valor);
      });
      return anclados;
    };
    siguiendo.acordes = anclar(siguiendo.acordesDeLaGrabacion || []);
    siguiendo.energias = anclar(siguiendo.energiasDeLaGrabacion || []);
    siguiendo.ciclo = cicloDelTema();
  }

  /** La grabación que se seguía acabó (o se paró): la banda vuelve a lo suyo. */
  function alAcabarLaGrabacion(archivo, ficha) {
    if (!siguiendo || siguiendo.origen !== 'grabacion' || siguiendo.archivo !== archivo) return;
    if (ficha && siguiendo.ficha && ficha !== siguiendo.ficha) return;   // acabó un lanzamiento anterior, no el que se sigue
    dejarDeSeguir();
    avisar('');
  }

  // El bloqueo de tempo, PRESTADO por TempoPrestado (un dueño para enlace, relevo, conjunto y tocar encima: cruzados se
  // pisaban y el bloqueo podía quedarse puesto para siempre). Forzado: pulsar 🎧 es un gesto del usuario; al soltar, se
  // le devuelve. Quieto: sin el rubato por secciones ni el ritardando final, que mueven el tempo sin mirar el bloqueo
  // (el rubato lo restaura TempoPrestado antes de apagarlo: apagado sin más devolvía el tempo a SU base en el compás
  // siguiente — medido 08-10 en pop: 119,9 → 105).
  function imponerTempo() {
    if (!siguiendo || !window.state) return;
    window.TempoPrestado?.pedir?.('tocar-encima', siguiendo.bpm, { forzar: true, quieto: true });
  }

  function imponer() {
    if (!siguiendo || !window.state) return;
    imponerTempo();
    if (siguiendo.tono) {
      const raiz = window.EnlaceDeCancion?.imponerTono?.(siguiendo.tono);
      if (Number.isFinite(raiz)) siguiendo.raizImpuesta = raiz;
    }
  }

  /** Gancho tras cada reroll (la exportación de rerollAutoComposerSongVariation): la canción nueva, en el tono del tema. */
  function alRerollar() {
    if (!siguiendo) return;
    imponer();
    if (siguiendo.origen === 'tema') TocarEncima.acompanamiento?.empezar?.();   // la canción nueva puede traer pistas nuevas
  }

  function dejarDeSeguir() {
    const st = window.state;
    if (siguiendo && st) window.TempoPrestado?.soltar?.('tocar-encima');
    siguiendo = null;
    TocarEncima.groove?.soltar?.();
    TocarEncima.secciones?.soltar?.();
    window.AlineacionExterna?.soltar?.('tema');
    TocarEncima.acompanamiento?.soltar?.();
    pintarBotones();
  }

  /** «El 1»: el compás de la banda se mueve para que su 1 caiga donde se ha pulsado. */
  function marcarElUno() {
    const st = window.state;
    const contexto = window.audioCtx;
    if (!siguiendo || siguiendo.origen !== 'tema' || !st || !contexto || st.playing !== true) return;
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    const proximo = Number(st.nextNoteTime);
    const pasoAbsoluto = Number(st.playbackStepCounter);
    if (!(duracionPaso > 0) || !Number.isFinite(proximo) || !Number.isFinite(pasoAbsoluto)) return;
    const pasos = Number(window.STEPS) || 16;
    // Lo que se oye de Ravero sale con la latencia de salida: su 1 tiene que programarse ANTES del gesto.
    const latencia = (Number(contexto.outputLatency) || 0) + (Number(contexto.baseLatency) || 0);
    const cuando = contexto.currentTime - latencia;
    const compasAqui = (pasoAbsoluto + (cuando - proximo) / duracionPaso) / pasos;
    const errorSegundos = (compasAqui - Math.round(compasAqui)) * pasos * duracionPaso;   // + = la banda va por delante
    // Siempre ESPERANDO (adelantar de golpe amontonaría notas ya programadas), como alinear del modo conjunto.
    const moverSegundos = errorSegundos >= 0 ? errorSegundos : pasos * duracionPaso + errorSegundos;
    st.nextNoteTime = proximo + moverSegundos;
    // CALIBRAR: dónde cae el gesto respecto a la rejilla que se está oyendo = el retraso de la captura de este
    // aparato (más el del gesto). Se promedia con lo que hubiera y se guarda; las correcciones lo usan.
    const rejilla = siguiendo.ultimaRejilla;
    if (siguiendo.origen === 'tema' && rejilla && rejilla.negra > 0) {
      let desvio = (cuando - rejilla.uno) % rejilla.negra;
      if (desvio > rejilla.negra / 2) desvio -= rejilla.negra;
      if (desvio < -rejilla.negra / 2) desvio += rejilla.negra;
      calibracion = Math.max(-0.15, Math.min(0.15, 0.5 * calibracion + 0.5 * desvio));
      try { window.localStorage.setItem(CLAVE_DE_LA_CALIBRACION, String(calibracion)); } catch (e) { console.warn('[TocarEncima] sin almacén: la calibración vale solo para esta sesión', e); }
    }
    avisar(`El 1, aquí. Desde ahora lo mantengo encajado (calibrado: ${Math.round(calibracion * 1000)} ms).`);
  }

  function alPulsarElBoton() {
    if (escucha || siguiendo) { dejarDeEscuchar(); dejarDeSeguir(); avisar(''); return; }
    empezarAEscuchar().catch((e) => { window.RedDeFallos?.avisar(e, 'TocarEncima: escuchar'); avisar('No se pudo escuchar.'); });
  }

  document.addEventListener('click', (evento) => {
    const objetivo = evento.target;
    if (!objetivo || !objetivo.id) return;
    if (BOTONES.includes(objetivo.id)) alPulsarElBoton();
    else if (BOTONES_DEL_UNO.includes(objetivo.id)) marcarElUno();
  });

  /** La portada se construye al vuelo (simple-mode.js, al mostrarse): al nacer pide que se le pinte lo vigente. */
  function repintar() {
    avisar(ultimoAviso);
    pintarBotones();
    TocarEncima.acompanamiento?.pintar?.();
  }

  const TocarEncima = {
    alRerollar, seguir, escucharFlujo, marcarElUno, dejarDeSeguir, seguirGrabacion, alAcabarLaGrabacion, sigueLasGrabaciones, alternarGrabaciones,
    acordePrevisto, faseDelTema, anclarGrabacion, repintar, avisar, centsDeAfinacion,
    /** Lo último que llega del tema (el relevo de tocar-encima-acompana.js mira ahí si trae graves). */
    audioReciente: (segundos) => { const ventana = ventanaReciente(segundos, segundos * 0.8); return ventana && { muestras: ventana.muestras, frecuencia: escucha.frecuencia }; },
    estado: () => ({ escuchando: Boolean(escucha), siguiendo, calibracion, sigueLasGrabaciones: sigueLasGrabacionesActivo }),
  };
  window.TocarEncima = TocarEncima;
})();
