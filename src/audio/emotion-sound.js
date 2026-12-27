/**
 * EMOCIÓN AUDIBLE — que las nueve emociones se OIGAN, no solo se compongan.
 * ============================================================================
 * El motor de emoción existe desde hace tiempo, tiene nueve emociones y está cableado en
 * ocho sitios. Pero mirando A QUÉ está cableado —modos, tempo, dinámica, articulación,
 * disonancia y contorno— resulta que todo eso es COMPOSICIÓN: qué notas y con qué fuerza.
 * La emoción no tocaba ni el timbre, ni el espacio, ni la mezcla.
 *
 * Y en música real la emoción se transmite sobre todo por el SONIDO. Una canción triste no
 * es solo notas menores tocadas flojo: es un filtro más cerrado, más reverb, más lejos,
 * menos brillo. Una eufórica es lo contrario — cerca, brillante, seca y ancha. Con el
 * cableado anterior, las nueve emociones sonaban con el MISMO timbre y el MISMO espacio,
 * y por eso no se notaban.
 *
 * QUÉ MUEVE, y por qué esos tres ejes:
 *   · BRILLO (filtro de los canales melódicos). El eje más directo: la tristeza cierra el
 *     filtro, la alegría y la furia lo abren. Es lo que un músico hace con la boquilla o
 *     con la púa sin pensarlo.
 *   · DISTANCIA (envío a reverb). Lo que separa "te lo cuento al oído" de "lo oyes desde
 *     el fondo de la sala". La nostalgia y el asombro viven lejos; la agresividad, encima.
 *   · ANCHURA (paneo). Una emoción íntima es estrecha y central; una épica se abre.
 *
 * CÓMO. Igual que la automatización continua: se SUMA a los AudioParam en vez de asignar
 * valores, así que convive con el sistema de volumen por rol, el sidechain y la
 * automatización por compás sin pelearse con ninguno. Y con rampas LARGAS (8 s): un cambio
 * de emoción es un cambio de luz, no un corte.
 *
 * Se aplica con MEDIDA a propósito. Estos ejes son sutiles por diseño: si se nota que "ha
 * cambiado un efecto", está mal puesto. Lo que se debe notar es que la canción se siente
 * distinta sin saber muy bien por qué.
 *
 * Knobs: window.EMOTION_SOUND = false · EMOTION_SOUND_DEPTH (0..2)
 */
(function () {
  'use strict';

  // Los tres ejes por emoción. Valores RELATIVOS (0 = neutro), no absolutos:
  //   brillo    −1..+1  multiplica el cutoff del canal (−1 ≈ mitad, +1 ≈ doble)
  //   distancia −1..+1  suma al envío de reverb
  //   anchura   −1..+1  abre o cierra el paneo de las voces
  const SONIDO = {
    // Cerca, brillante y abierta. Nada que esconder.
    alegria:     { brillo: 0.55, distancia: -0.15, anchura: 0.35 },
    // Filtro cerrado y lejos: el gesto sonoro de la tristeza es la DISTANCIA, no el volumen.
    tristeza:    { brillo: -0.60, distancia: 0.45, anchura: -0.25 },
    // Encima del oyente y sin aire: la furia no tiene reverb, no da espacio para respirar.
    furia:       { brillo: 0.70, distancia: -0.40, anchura: 0.10 },
    agresividad: { brillo: 0.62, distancia: -0.45, anchura: 0.05 },
    // Íntima: cerca, estrecha y con el filtro algo cerrado (cálida, no brillante).
    amor:        { brillo: -0.20, distancia: 0.05, anchura: -0.30 },
    // Lejos y velada — el sonido del recuerdo. Es la que más reverb lleva junto al asombro.
    nostalgia:   { brillo: -0.42, distancia: 0.55, anchura: 0.15 },
    // Enorme: muy ancha, muy lejos y brillante. La emoción "catedral".
    asombro:     { brillo: 0.30, distancia: 0.70, anchura: 0.60 },
    // Suave y equilibrada: apenas se desvía de lo neutro, que ES la serenidad.
    serenidad:   { brillo: -0.15, distancia: 0.25, anchura: 0.10 },
    // Abriéndose: brillo y anchura al alza, sin la distancia del asombro.
    esperanza:   { brillo: 0.38, distancia: 0.10, anchura: 0.30 },
    // Las seis del 2026-10-21 (ver EMOTIONS en emotion-engine.js).
    // Cerrada, encima y estrecha: la ansiedad no tiene aire ni sitio. Lo contrario del asombro.
    ansiedad:    { brillo: -0.35, distancia: -0.30, anchura: -0.40 },
    // Ancha y lejana como el asombro, pero con brillo pleno: la catedral con el sol entrando.
    epica:       { brillo: 0.50, distancia: 0.55, anchura: 0.65 },
    // Cerca y brillante, anchura media: se planta delante sin la sequedad de la furia.
    osadia:      { brillo: 0.50, distancia: -0.25, anchura: 0.20 },
    // Lejos, ancha y velada: el asombro sin brillo. Se oye el sitio, no quién toca.
    misterio:    { brillo: -0.45, distancia: 0.60, anchura: 0.45 },
    // Cerca, cálida y estrecha, con algo más de brillo que el amor: piel, no manta.
    deseo:       { brillo: -0.10, distancia: -0.05, anchura: -0.25 },
    // Abierta del todo, encima y ancha: la alegría con el filtro a tope.
    euforia:     { brillo: 0.70, distancia: -0.10, anchura: 0.45 },
  };

  // Canales melódicos: la percusión NO se toca. Cerrarle el filtro a un charles o
  // alejarlo con reverb no transmite tristeza, solo ensucia el ritmo.
  // MUDA OTRA VEZ HASTA 2026-09-25 (espía de contexto, "¿los acompañantes saben en qué emoción
  // están?"). Esta lista se buscaba SOLO en `window.channels`, que tiene kick/snare/hihat/bass/clap:
  // ninguna de estas siete existe ahí, así que tras el arreglo del 07-30 (ya leía la emoción buena)
  // la capa seguía sin montar UN nodo. Mismo agujero que tuvo continuous-automation hasta el 08-15:
  // las pistas melódicas tienen canal por pista en trigger-one-shot (canalesMelodicosActivos). Y
  // faltaban las pistas de BANDA —guitarras, metales, órgano— y el arp y la cama: en rock, funk o
  // jazz el líder se habría cerrado con la tristeza y la banda seguido neutra.
  const CANALES = ['lead', 'instrument', 'strings', 'pad', 'chords', 'keys', 'synth_stab',
    'guitar_lead', 'guitar_rhythm', 'brass', 'organ', 'arp', 'texture'];
  // El canal melódico nace con el filtro ABIERTO a 20 kHz: desplazarlo ±720 Hz (lo de los canales
  // del mixer) no se oye. Aquí el brillo es PROPORCIONAL y solo hacia abajo —no se puede abrir un
  // filtro que ya está abierto—: tristeza (−0,60) ≈ 8,7 kHz, nostalgia ≈ 11 kHz, amor ≈ 15 kHz.
  // Es quitar aire, no apagar: que la canción "se sienta" más velada sin sonar a filtro.
  const OCTAVAS_DE_BRILLO_MELODICO = 2;

  // GUITARRAS (2026-09-25). Salen por el ampli compartido y no tienen canal melódico: se les mueve
  // el TONO del ampli. La presencia (estante de 2,6 kHz) va en los DOS sentidos —es la única asa de
  // todo el motor donde la alegría y la furia pueden abrir algo, porque el canal melódico ya nace
  // abierto y seco—; la pantalla solo baja: abrirla por encima de lo calibrado devuelve el fizz que
  // costó tres pasadas domar.
  const DB_DE_PRESENCIA_POR_BRILLO = 4;      // furia +0,70 → +2,8 dB; tristeza −0,60 → −2,4 dB
  const OCTAVAS_DE_PANTALLA = 1;             // tristeza: 3,5 kHz → ~2,3 kHz, la guitarra con el tono cerrado

  const SEGUNDOS_DE_TRANSICION = 8;   // un cambio de emoción es un cambio de luz, no un corte

  let montado = null;   // { ctx, emocion, perfil, nodos: [], entradas: [{ fuente, objetivo }], pistas: Set, canales: Set }

  // Los canales de una pista: el del mixer clásico, o TODOS sus canales melódicos (trigger-one-shot
  // abre uno por ruta de salida). Con solo el primero, una pista con dos rutas se oscurecía por una
  // y la otra seguía a 20 kHz: la copia velada y la brillante sonando juntas (2026-09-25).
  function canalesDe(nombre, melodicos) {
    const delMixer = window.channels && window.channels[nombre];
    if (delMixer) return [delMixer];
    return melodicos.filter((canal) => canal && canal.__pista === nombre);
  }

  function profundidad() {
    const d = Number(window.EMOTION_SOUND_DEPTH);
    return Number.isFinite(d) ? Math.max(0, Math.min(2, d)) : 1;
  }

  function emocionActual() {
    try {
      const st = window.state || {};
      // LA FUENTE ES `autoComposerSongEmotion` (2026-07-30). Esta capa llevaba MUERTA desde
      // que se escribió, por dos lecturas que nunca devuelven nada:
      //   · `EmotionDirector.current()` — ese objeto expone `atBar`/`perfilActivo`, NUNCA
      //     `current`, así que el guard `typeof === 'function'` era siempre falso; y además
      //     EmotionDirector habla otro vocabulario (danza/lamento/aire/himno), el del ARCO
      //     de tensión, no el de las nueve emociones.
      //   · `state.autoComposerEmotion` — sin "Song". Nadie escribe esa clave en todo el
      //     repo. La que sí existe la escribe EmotionEngine.rollSongEmotion por canción.
      // Consecuencia: `SONIDO[emocion]` era siempre undefined → desmontar() → el TIMBRE y el
      // ESPACIO no seguían nunca a la emoción, mientras la composición sí (EmotionEngine
      // sesga escala, tempo, dinámica y articulación). O sea, exactamente lo que el usuario
      // oye: "el líder transmite una emoción y otros instrumentos otra".
      // Las dos tablas de nueve emociones casan EXACTAMENTE (verificado: alegria, tristeza,
      // furia, agresividad, amor, nostalgia, asombro, serenidad, esperanza) — esta capa se
      // escribió para encajar con el motor y solo le faltaba mirar donde debía.
      const deLaCancion = String(st.autoComposerSongEmotion || '').toLowerCase();
      if (deLaCancion) return deLaCancion;
      return String(st.autoComposerEmotion || st.emotion || '').toLowerCase();
    } catch (e) { return ''; }
  }

  function desmontar() {
    if (!montado) return;
    const { ctx, nodos } = montado;
    montado = null;
    // SIN SALTO (02-10, auditoría de sonido): parar en seco las constantes y los LFO sumados a
    // los parámetros devolvía de golpe el corte de los canales (miles de Hz), el paneo y el
    // envío de reverb. En directo bajan a cero en ~0,3 s y luego se sueltan; offline, en el acto.
    const enDirecto = ctx && ctx.state === 'running' && !(typeof ctx.startRendering === 'function');
    const soltar = () => {
      for (const nodo of nodos) {
        try { if (nodo.stop) nodo.stop(); } catch (e) { window.RedDeFallos?.avisar(e, "ya parado"); }
        try { nodo.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, "noop"); }
      }
    };
    if (!enDirecto) { soltar(); return; }
    const ahora = ctx.currentTime;
    for (const nodo of nodos) {
      const param = nodo.offset || nodo.gain || null; // la constante o la profundidad del LFO
      try { if (param) { if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(ahora); else param.cancelScheduledValues(ahora); param.setTargetAtTime(0, ahora, 0.1); } } catch (e) { window.RedDeFallos?.avisar(e, 'fundir la capa de emoción'); }
    }
    setTimeout(soltar, 700);
  }

  // ── EL TIMÓN, AL MOMENTO (2026-10-19) ──────────────────────────────────────────────────────
  // El eje de oscuridad solo inclinaba el SORTEO de la emoción, y el sorteo es por canción: el
  // oyente movía el timón y durante minutos no pasaba nada; cuando algo cambiaba ya no lo ligaba
  // a su gesto. Quien lleva el timón tiene que oír que le han hecho caso en el acto. Aquí el eje
  // se SUMA al perfil de la emoción —no lo sustituye—, y llega en segundo y medio, no en ocho.
  // Del lado oscuro vela, aleja y estrecha; del lado claro deshace lo mismo: a una canción triste
  // le quita el velo y la distancia (el filtro melódico nace abierto, más brillo que eso no hay;
  // el ampli de guitarra sí sube su presencia). La composición sigue al eje más tarde, en la
  // siguiente sección (EmotionEngine.reconsiderarPorElTimon).
  //
  // RECORRIDO PROPIO (2026-11-05, «no se aprecian los movimientos del timón»): el eje se SUMABA al
  // perfil de la emoción y el canal melódico solo puede cerrarse desde 20 kHz y subir la reverb
  // desde cero. Con una emoción clara (furia +0,70 de brillo, alegría, euforia, osadía, épica,
  // agresividad) el timón a oscuridad MÁXIMA se quedaba en +0,15: ni filtro, ni reverb, ni paneo
  // (no hay panner melódico). Medido en vivo: cuatro nodos montados, todos a cero. Ahora en el canal
  // melódico la oscuridad tiene su recorrido APARTE de la emoción —cierra sus octavas y añade su
  // reverb aunque la emoción sea clara— y además mueve el NIVEL: del lado oscuro el solista se
  // retira y el colchón sube; del claro el solista se adelanta. En el mixer clásico y en los amplis
  // de guitarra, que sí van en los dos sentidos, se sigue sumando como antes.
  // Knob: window.TIMON_AL_MOMENTO = false — el eje vuelve a no tocar el sonido (ni a repensar la emoción).
  const TIMON_SOBRE_EL_SONIDO = { brillo: -0.55, distancia: 0.40, anchura: -0.20 };   // con el eje a tope (oscuridad 1)
  // Nivel por familia, en ganancia lineal sumada al canal (1 = sin tocar): −0,30 ≈ −3 dB, +0,19 ≈ +1,5 dB.
  const PISTAS_SOLISTAS = ['lead', 'instrument', 'guitar_lead', 'arp', 'synth_stab', 'brass'];
  const PISTAS_DE_COLCHON = ['pad', 'texture', 'strings', 'chords', 'keys', 'organ', 'guitar_rhythm'];
  const NIVEL_DEL_TIMON = { solistaOscuro: -0.30, solistaClaro: 0.19, colchonOscuro: 0.15 };
  const SEGUNDOS_DE_RESPUESTA_AL_TIMON = 1.5;
  const NEUTRO_DE_SONIDO = { brillo: 0, distancia: 0, anchura: 0 };
  // El recorrido del timón aparte del de la emoción (canal melódico): oscuridad −1..+1.
  const octavasDeCierreDelTimon = (p) => Math.min(0, TIMON_SOBRE_EL_SONIDO.brillo * p.oscuridad) * OCTAVAS_DE_BRILLO_MELODICO;
  const nivelDelTimon = (nombre, p) => {
    if (PISTAS_SOLISTAS.includes(nombre)) return p.oscuridad > 0 ? NIVEL_DEL_TIMON.solistaOscuro * p.oscuridad : NIVEL_DEL_TIMON.solistaClaro * -p.oscuridad;
    if (PISTAS_DE_COLCHON.includes(nombre)) return p.oscuridad > 0 ? NIVEL_DEL_TIMON.colchonOscuro * p.oscuridad : 0;
    return 0;
  };

  function inclinacionDelTimon() {
    if (window.TIMON_AL_MOMENTO === false) return 0;
    const timon = window.Timon;
    if (!timon || typeof timon.leer !== 'function' || (typeof timon.activo === 'function' && !timon.activo())) return 0;
    const inclinacion = (Number(timon.leer('oscuridad')) - 0.5) * 2;   // −1 claro … +1 oscuro
    if (!Number.isFinite(inclinacion) || Math.abs(inclinacion) < 0.08) return 0;   // el timón en el centro no colorea
    return Math.max(-1, Math.min(1, inclinacion));
  }

  /** `brillo/distancia/anchura` = emoción + timón (lo que usan el mixer clásico y los amplis);
   *  `oscuridad` = la inclinación sola, para el recorrido propio del canal melódico. */
  function perfilEfectivo(emocion, inclinacion) {
    const deLaEmocion = SONIDO[emocion] || NEUTRO_DE_SONIDO;
    const acotado = (valor) => Math.max(-1, Math.min(1, valor));
    return {
      brillo: acotado(deLaEmocion.brillo + TIMON_SOBRE_EL_SONIDO.brillo * inclinacion),
      distancia: acotado(deLaEmocion.distancia + TIMON_SOBRE_EL_SONIDO.distancia * inclinacion),
      anchura: acotado(deLaEmocion.anchura + TIMON_SOBRE_EL_SONIDO.anchura * inclinacion),
      oscuridad: inclinacion,
      // Lo de la emoción sola, para que el canal melódico no pierda lo suyo al separar el timón.
      brilloDeLaEmocion: deLaEmocion.brillo,
      distanciaDeLaEmocion: deLaEmocion.distancia,
    };
  }

  function enRenderOffline(ctx) {
    return (typeof ctx.startRendering === 'function') || window.__RADIO_RENDER_OFFLINE === true;
  }

  /** Lleva una constante a su valor. En radio, SIN RAMPA (2026-07-30): cada TROZO estrena
   *  OfflineAudioContext y la capa se remonta por trozo; una rampa de 8 s arrancaba de cero en cada
   *  empalme —un diente de sierra de brillo, reverb y paneo sincronizado con las costuras—. El arco
   *  emocional es de la CANCIÓN, no del trozo: en offline se pone el valor y se acabó. */
  function llevar(ctx, fuente, cantidad, segundos) {
    const offset = fuente.offset;
    if (enRenderOffline(ctx)) { offset.setValueAtTime(cantidad, ctx.currentTime); return; }
    const ahora = ctx.currentTime;
    try {
      if (offset.cancelAndHoldAtTime) offset.cancelAndHoldAtTime(ahora);
      else { offset.cancelScheduledValues(ahora); offset.setValueAtTime(offset.value, ahora); }
      offset.linearRampToValueAtTime(cantidad, ahora + segundos);
    } catch (e) { window.RedDeFallos?.avisar(e, 'llevar la capa de emoción'); }
  }

  /** Constante sumada a un AudioParam: no sustituye, desplaza. Se monta SIEMPRE (también a cero),
   *  porque el timón o la emoción siguiente pueden necesitarla y moverla en sitio no tiene costura;
   *  remontar sí (bajaba a cero y volvía a subir). `objetivo(perfil)` dice cuánto vale con cada perfil. */
  function montarDesplazamiento(ctx, param, objetivo, perfil, grupo) {
    if (!param || typeof ctx.createConstantSource !== 'function') return;
    // Un oscilador constante a 0 Hz no sirve; se usa un ConstantSourceNode, que existe
    // justo para esto (y en el render offline de la radio también).
    const fuente = ctx.createConstantSource();
    fuente.offset.setValueAtTime(0, ctx.currentTime);
    llevar(ctx, fuente, objetivo(perfil), SEGUNDOS_DE_TRANSICION);
    fuente.connect(param);
    try { fuente.start(); } catch (e) { window.RedDeFallos?.avisar(e, 'start'); }
    montado.nodos.push(fuente);
    montado.entradas.push({ fuente, objetivo });
    if (Array.isArray(grupo)) grupo.push(fuente);
  }

  // EL AMPLI QUE SE VA SUELTA SUS CONSTANTES (2026-12-09, revisión de fugas medida en vivo: 81 ConstantSource vivas
  // tras diez cambios entre géneros de guitarra). El ampli compartido se reconstruye entero al cambiar de pantalla
  // (trigger-one-shot.js), y sus tres desplazamientos —presencia, nivel, pantalla— seguían arrancados para siempre,
  // reteniendo el ampli viejo con su convolver. El ampli ya no suena: se paran en el acto, sin rampa.
  function soltarAmplisQueYaNoEstan(amplis) {
    if (!montado || !montado.porAmpli) return;
    const vigentes = new Set(amplis.map((ampli) => ampli.pantalla || ampli.presencia).filter(Boolean));
    for (const [clave, fuentes] of montado.porAmpli) {
      if (vigentes.has(clave)) continue;
      for (const fuente of fuentes) {
        try { fuente.stop(); } catch (e) { window.RedDeFallos?.avisar(e, 'ya parado'); }
        try { fuente.disconnect(); } catch (e) { window.RedDeFallos?.avisar(e, 'noop'); }
      }
      const soltadas = new Set(fuentes);
      montado.nodos = montado.nodos.filter((nodo) => !soltadas.has(nodo));
      montado.entradas = montado.entradas.filter((entrada) => !soltadas.has(entrada.fuente));
      montado.canales.delete(clave);
      montado.porAmpli.delete(clave);
    }
  }

  function llevarTodoA(perfil, segundos) {
    if (!montado) return;
    montado.perfil = perfil;
    for (const entrada of montado.entradas) {
      const cantidad = entrada.objetivo(perfil);
      if (Number.isFinite(cantidad)) llevar(montado.ctx, entrada.fuente, cantidad, segundos);
    }
  }

  function mismoPerfil(uno, otro) {
    return Boolean(uno && otro) && ['brillo', 'distancia', 'anchura', 'oscuridad'].every((eje) => Math.abs((uno[eje] || 0) - (otro[eje] || 0)) < 0.005);
  }

  /** Tick por compás. Lo llama run-bar-maintenance; y el timón al mover la oscuridad (Timon.fijar), para
   *  responder YA y no al compás siguiente. */
  function ensureEmotionSound(segundosDeRespuesta) {
    if (window.EMOTION_SOUND === false) { desmontar(); return; }
    const ctx = window.audioCtx;
    const estado = window.state;
    // DESMONTAR al apagar el AutoDJ (2026-07-30): este `return` salía SIN desmontar, así que
    // los ConstantSourceNode seguían sumando su desplazamiento a los AudioParam (−720 Hz de
    // cutoff en tristeza, +0,054 al send de reverb, ±0,22 de paneo) durante el resto de la
    // sesión, incluso tocando a mano. No se notaba porque la capa llevaba muerta desde que se
    // escribió (leía una clave de estado que nadie escribe); al arreglarla, el pegado sería
    // nuevo y sin vía de recuperación salvo EMOTION_SOUND=false.
    if (!ctx || !estado || !estado.autoComposerEnabled) { desmontar(); return; }
    const emocion = emocionActual();
    const inclinacion = inclinacionDelTimon();
    if (!SONIDO[emocion] && inclinacion === 0) { desmontar(); return; }
    const perfil = perfilEfectivo(emocion, inclinacion);

    // Remontar solo si cambió el CONTEXTO (en la radio cada trozo trae un OfflineAudioContext nuevo
    // y los nodos del anterior no valen — la trampa recurrente de este motor, ver
    // continuous-automation y genre-signature-fx). Si cambia la emoción o el timón, las constantes
    // montadas se LLEVAN al perfil nuevo: la emoción en 8 s (un cambio de luz, no un corte), el
    // timón en segundo y medio (el oyente tiene que oír que le han hecho caso).
    if (!montado || montado.ctx !== ctx) {
      desmontar();
      montado = { ctx, emocion, perfil, nodos: [], entradas: [], pistas: new Set(), canales: new Set(), porAmpli: new Map() };
    } else if (!mismoPerfil(montado.perfil, perfil)) {
      const segundos = montado.emocion !== emocion ? SEGUNDOS_DE_TRANSICION
        : (Number(segundosDeRespuesta) > 0 ? Number(segundosDeRespuesta) : SEGUNDOS_DE_RESPUESTA_AL_TIMON);
      montado.emocion = emocion;
      llevarTodoA(perfil, segundos);
    }
    montado.emocion = emocion;
    // Los canales melódicos nacen PEREZOSOS, con la primera nota de cada pista: se mira cada
    // compás y se monta SOLO lo que falta. Sin remontar lo ya montado, que en el directo
    // reiniciaría su rampa cada vez que entra una pista nueva.
    const melodicos = (typeof window.canalesMelodicosActivos === 'function') ? (window.canalesMelodicosActivos({ todos: true }) || []) : [];
    const escala = profundidad();
    CANALES.forEach((nombre, indice) => canalesDe(nombre, melodicos).forEach((ch) => {
      if (montado.canales.has(ch)) return;
      montado.canales.add(ch);
      montado.pistas.add(nombre);
      if (ch.filter && ch.filter.frequency) {
        if (ch.__esMelodico) {
          // BRILLO proporcional sobre el filtro abierto (ver OCTAVAS_DE_BRILLO_MELODICO); solo hacia abajo.
          // La emoción cierra lo suyo y el timón lo suyo, aparte: con una emoción clara el eje seguía cerrando.
          const abierto = Number(ch.filter.frequency.value) || 20000;
          montarDesplazamiento(ctx, ch.filter.frequency,
            (p) => abierto * (Math.pow(2, (Math.min(0, p.brilloDeLaEmocion ?? p.brillo) * OCTAVAS_DE_BRILLO_MELODICO + octavasDeCierreDelTimon(p)) * escala) - 1), montado.perfil);
        } else {
          // BRILLO en el mixer clásico: el cutoff se desplaza en Hz. 1200 Hz de recorrido total
          // es audible como "se abre / se cierra" sin llegar a sonar a barrido.
          montarDesplazamiento(ctx, ch.filter.frequency, (p) => p.brillo * 1200 * escala, montado.perfil);
        }
      }
      // DISTANCIA: envío a reverb. Recorrido corto (0.12) porque el send ya lo mueven
      // otros sistemas y aquí solo queremos inclinar la balanza. En el canal melódico el send
      // nace a CERO: sumarle algo negativo (furia, agresividad) invertiría la polaridad de la
      // reverb en vez de secarla — ahí solo se acerca quitando lo que no hay, o sea, nada.
      if (ch.postReverbSend && ch.postReverbSend.gain) {
        // Melódico: el timón oscuro SIEMPRE añade su reverb (aunque la emoción sea seca); el claro quita de lo que haya.
        montarDesplazamiento(ctx, ch.postReverbSend.gain,
          (p) => (ch.__esMelodico
            ? Math.max(0, p.distanciaDeLaEmocion ?? p.distancia) + Math.max(0, TIMON_SOBRE_EL_SONIDO.distancia * p.oscuridad) - (p.oscuridad < 0 ? Math.min(Math.max(0, p.distanciaDeLaEmocion ?? 0), TIMON_SOBRE_EL_SONIDO.distancia * -p.oscuridad) : 0)
            : p.distancia) * 0.12 * escala, montado.perfil);
      }
      // NIVEL por el timón (solo melódico, ver NIVEL_DEL_TIMON): es el asa que se OYE. Sumado a la ganancia
      // del nodo del sidechain, convive con el ducking y con el fader (que va en otro nodo).
      if (ch.__esMelodico && ch.gain && ch.gain.gain && nivelDelTimon(nombre, { oscuridad: 1 }) !== 0) {
        montarDesplazamiento(ctx, ch.gain.gain, (p) => nivelDelTimon(nombre, p) * escala, montado.perfil);
      }
      // ANCHURA: se reparte por voces — unas se abren a un lado y otras al otro, que es lo
      // que ensancha de verdad. Un desplazamiento igual en todas solo movería la imagen. (El
      // canal melódico no lleva panner —costaba 3 dB en mono—: ahí este eje no existe.)
      if (ch.pan && ch.pan.pan) {
        const lado = indice % 2 === 0 ? 1 : -1;
        montarDesplazamiento(ctx, ch.pan.pan, (p) => p.anchura * 0.22 * lado * escala, montado.perfil);
      }
    }));

    const amplis = (typeof window.canalesMelodicosActivos === 'function' && typeof window.canalesMelodicosActivos.amplisDeGuitarra === 'function')
      ? window.canalesMelodicosActivos.amplisDeGuitarra() : [];
    soltarAmplisQueYaNoEstan(amplis);
    amplis.forEach((ampli) => {
      const clave = ampli.pantalla || ampli.presencia;
      if (!clave || montado.canales.has(clave)) return;
      montado.canales.add(clave);
      montado.pistas.add(ampli.pista);
      const fuentesDelAmpli = [];
      montado.porAmpli.set(clave, fuentesDelAmpli);
      if (ampli.presencia && ampli.presencia.gain) {
        montarDesplazamiento(ctx, ampli.presencia.gain, (p) => p.brillo * DB_DE_PRESENCIA_POR_BRILLO * escala, montado.perfil, fuentesDelAmpli);
      }
      // NIVEL por el timón también en la guitarra (solista se retira / adelanta, rítmica sube de colchón):
      // proporcional a la ganancia de salida del ampli, que no es 1.
      const familia = /lead/.test(String(ampli.pista)) ? 'guitar_lead' : 'guitar_rhythm';
      if (ampli.post && ampli.post.gain) {
        const base = Number(ampli.post.gain.value) || 0.66;
        montarDesplazamiento(ctx, ampli.post.gain, (p) => nivelDelTimon(familia, p) * base * escala, montado.perfil, fuentesDelAmpli);
      }
      if (ampli.pantalla && ampli.pantalla.frequency) {
        const calibrada = Number(ampli.pantalla.frequency.value) || 3500;
        montarDesplazamiento(ctx, ampli.pantalla.frequency,
          (p) => calibrada * (Math.pow(2, Math.min(0, p.brillo) * OCTAVAS_DE_PANTALLA * escala) - 1), montado.perfil, fuentesDelAmpli);
      }
    });
  }

  // Para las varas: qué emoción está montada y sobre qué pistas (sin global nuevo).
  ensureEmotionSound.estado = () => (montado
    ? { emocion: montado.emocion, perfil: { ...montado.perfil }, inclinacionDelTimon: inclinacionDelTimon(), pistas: [...montado.pistas], nodos: montado.nodos.length,
      // Lo que vale cada asa con el perfil montado (para comprobar en vivo que el timón mueve algo).
      asas: montado.entradas.map((entrada) => +Number(entrada.objetivo(montado.perfil)).toFixed(3)) }
    : { emocion: emocionActual(), perfil: null, inclinacionDelTimon: inclinacionDelTimon(), pistas: [], nodos: 0 });
  ensureEmotionSound.perfilEfectivo = perfilEfectivo;

  function stopEmotionSound() { desmontar(); }

  window.ensureEmotionSound = ensureEmotionSound;
  window.stopEmotionSound = stopEmotionSound;
  window.__emotionSoundTabla = SONIDO;
  window.__emotionSoundActiva = () => (montado ? { emocion: montado.emocion, nodos: montado.nodos.length } : null);
})();
