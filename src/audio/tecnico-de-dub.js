/**
 * TÉCNICO DE DUB 🎚 — la mesa de mezclas es el instrumento (2026-12-14)
 * ============================================================================
 * El usuario: «¿cómo sería un género dub?» → «dale». En el dub la canción es casi siempre la misma (el riddim);
 * lo que cambia es lo que el técnico hace en directo con la mesa: CALLA y DEVUELVE pistas enteras (se queda el
 * bajo con el bombo, el bajo se va y vuelve de golpe en el uno), LANZA un golpe al eco y deja que la espiral se
 * pierda, da un golpe de MUELLE en la caja, cierra el filtro de la banda antes de devolverla y, de vez en cuando,
 * una SIRENA. Los huecos son la música. Este módulo es ese técnico; el género `dub` (virtual sobre reggae, bandera
 * `autoComposerDubMode`) le da la canción: sus caras viven en dubFamily (recetas-y-paletas-data.js).
 *
 * CÓMO TOCA (y por qué así):
 *   · Por FRASES DE 4 COMPASES elige una «toma» (qué pistas suenan). Cambia siempre en el uno: un corte de mesa a
 *     mitad de compás suena a fallo, no a dub. Tras una toma sin bajo, la siguiente lo trae (el bajo que vuelve es
 *     el golpe del género). Nunca se callan bajo y batería a la vez: siempre queda algo que sostiene.
 *   · El corte va en el AUDIO, no en las notas: una ganancia por canal programada al `time` exacto del paso, con una
 *     rampa de ~4 ms. Callar notas (setChannelMute) dejaría sonando lo que ya estaba tocando y no cortaría en seco,
 *     que es justo el gesto del fader de dub. Asas: `sidechainGain` en los cinco canales del mixer clásico (kick,
 *     snare, hihat, bass, clap) y el nodo de entrada (`gain`) de cada canal melódico (trigger-one-shot): los dos
 *     nacen a 1 y están ahí para esto (el gate de production-fx usa los mismos).
 *   · EL ECO ES SUYO: un bus propio por contexto (delay a corchea con puntillo, realimentación con paso alto, paso
 *     bajo y una saturación suave dentro del lazo: cada vuelta sale más oscura y más lejos, como la cinta). No usa
 *     el delay global (fxDelay), que escriben space-motion, la cola dub de production-fx y el reactor: pelearse con
 *     ellos sería «toco y no cambia nada». Cada canal tiene un envío que nace a 0 y solo se abre en el golpe lanzado.
 *   · El MUELLE es una convolución corta y metálica fabricada aquí (ruido con un chirrido que baja y rebota).
 *   · (12-15) Además: el final de la frase de la melodía al eco (los dos últimos tiempos), el skank del uno al muelle,
 *     y un tiempo de eco por canción (corchea con puntillo casi siempre; a veces negra o negra con puntillo).
 *   · (12-15, «echo de menos más efectos tipo revert, eco…») La CAJA AL REVÉS (reverb que crece un compás y se corta en
 *     la caja siguiente), la CINTA QUE SE FRENA (el tiempo del eco se estira y lo que gira baja de tono), golpes al eco
 *     a mitad de frase, eco +2,3 dB y la sirena más a menudo.
 *   · Solo con el género dub y sin mezcla en curso: con el deslizador fuera de 0 o con una transición de género en
 *     marcha, el técnico devuelve todas las pistas y deja de tocar la mesa (las mezclas no pueden dar saltos).
 *
 * Vale igual en directo y en el render offline (cada contexto, su bus; todo se programa con el `time` del paso).
 * Se engancha por PASO desde run-sequencer-step, como las máquinas de industrial.
 *
 * EN CUALQUIER GÉNERO, DESDE EL MÓVIL (2026-12-24, el usuario: «podríamos tener un instrumento que sería “el técnico”…
 * lo podríamos activar en el mando a cualquier género»). El móvil (mando-tecnico.js) lo enciende con un nivel (suave,
 * medio, a tope) y le pide gestos sueltos, que caen a tiempo: `mando`, al final. Donde el género ya trae técnico, manda
 * el del género. Solo en directo: la radio se compone por adelantado y un gesto saldría minutos después.
 * Asas: window.TecnicoDeDub = { paso, activo, estado, ajustes, mando } · ajustes.activo = false lo apaga.
 */
(function () {
  'use strict';

  const ajustes = {
    activo: true,
    compasesPorFrase: 4,
    // 12-15, el usuario: «echo de menos más efectos tipo revert, eco… no se aprecian mucho» → el eco sube de 1,0 a 1,3.
    nivelDelEco: 1.3,            // retorno del eco (pasa por un panner: con fuente mono cuesta 3 dB, ver trigger-one-shot)
    nivelDelReves: 0.9,          // la reverb al revés que sube hacia la caja
    realimentacion: 0.5,         // −6 dB por vuelta: ~6 repeticiones audibles y la cola muere en unos segundos
    realimentacionEspiral: 0.72, // la espiral que crece un compás (−2,9 dB por vuelta); NUNCA ≥ 1: eso es un bucle sin fin
    nivelDelMuelle: 0.55,
    nivelDeLaSirena: 0.07,
  };

  // Qué pista es qué para el técnico (los nombres reales de las pistas del motor).
  const GRUPOS = {
    bombo: /^kick$/,
    caja: /^(snare|clap|rim)$/,
    charles: /^(hihat|ride|perc|shaker|hat)$/,
    bajo: /^(bass|bass_synth|sub)$/,
    skank: /^(guitar_rhythm|chords|guitar|synth_stab)$/,   // synth_stab: el acorde corto del techno de cara deep-dub
    teclas: /^(keys|pad|strings|organ|texture)$/,
    melodia: /^(lead|instrument|melody|guitar_lead|brass|vocal|horns|arp)$/,
  };
  // TOMAS: los grupos que se CALLAN. `todo` no calla nada.
  const TOMAS = {
    todo: [],
    riddim: ['skank', 'teclas', 'melodia'],                       // batería y bajo: el riddim desnudo
    hondo: ['caja', 'charles', 'skank', 'teclas', 'melodia'],     // solo bombo y bajo, lo más hondo del sound system
    sinBajo: ['bajo', 'melodia'],                                 // la banda esperando a que el bajo caiga
    sinBateria: ['bombo', 'caja', 'charles'],                     // bajo, skank y órgano flotando
    esqueleto: ['teclas', 'melodia'],                             // banda sin adornos
    skankSolo: ['bombo', 'charles', 'bajo', 'teclas', 'melodia'], // la caja y el skank, que se van al eco
  };
  // Cuánto pesa cada toma en cada fase de la canción. La intro abre desde abajo; el pico es casi siempre la banda.
  const PESOS_POR_FASE = {
    intro: { hondo: 3, riddim: 3, sinBajo: 1 },
    groove: { todo: 3, riddim: 2, esqueleto: 2, sinBateria: 1, hondo: 1, sinBajo: 1 },
    build: { sinBajo: 3, riddim: 2, todo: 2, skankSolo: 1 },
    peak: { todo: 5, riddim: 2, esqueleto: 2, hondo: 1 },
    break: { hondo: 3, sinBateria: 3, skankSolo: 2, riddim: 2 },
    outro: { hondo: 3, riddim: 3, sinBateria: 1 },
  };

  const busPorContexto = new WeakMap();
  const envioPorNodo = new WeakMap();
  const callados = new Set();   // AudioParams que el técnico tiene abajo (para devolverlos al salir)
  const estado = { toma: 'todo', tomaAnterior: 'todo', frase: -1, gestos: [], ultimoCompas: -1, cortes: 0, ecos: 0, muelles: 0, sirenas: 0,
    faseDeLaFrase: '', frasesEnLaFase: 0, fundidoDeVuelta: false, bajoAlUno: 0, tonoGirado: 0, reves: 0, cintaFrenada: 0, cintaLibreDesde: 0 };
  // LO ÚLTIMO QUE HA HECHO (2026-12-25, el usuario: «¿cómo sé lo que está haciendo el técnico, y si funciona?»). Hasta hoy
  // solo se sabía de oído. Cada gesto que de verdad sale —solo o pedido desde un móvil— se apunta aquí con su hora de
  // audio, y el mando lo enseña (mando-tecnico.js). Solo lo último: es un chivato, no un historial.
  function apuntarLoUltimo(gesto, cuando, pedido) {
    estado.ultimoHecho = { gesto, cuando, pedido: pedido === true, numero: ((estado.ultimoHecho && estado.ultimoHecho.numero) || 0) + 1 };
  }
  // LA FORMA (12-15): en la intro la banda se monta por capas y en el outro se desmonta, frase a frase; el resto, sorteo.
  const MONTAJE_DE_LA_INTRO = ['hondo', 'riddim', 'esqueleto', 'todo'];
  const DESMONTAJE_DEL_OUTRO = ['esqueleto', 'riddim', 'hondo', 'hondo'];

  // EL TÉCNICO EN OTROS GÉNEROS (2026-12-16, el usuario: «dale, empieza por reggae y deep-dub»). Cada perfil dice cuánta
  // mesa toca: en Dub la mesa es la protagonista; en reggae (caras roots y dub) adorna; en techno de cara deep-dub solo
  // eco y cinta, sin cortes, sin sirena y sin el bajo al uno (en techno el uno es del bombo). Probabilidades por frase o
  // por compás, las mismas plazas que tenía Dub. `pesos: null` = sin tomas (nada se calla).
  // Pocos gestos y sorteados: un gesto que sale en todas las canciones deja a Ravero previsible (FB 11-17).
  const PERFILES = {
    dub: { pesos: PESOS_POR_FASE, forma: true, pasoDeLaCaja: 8, pasoDelSkank: 12, ventanaDelSkank: 1, espiral: 0.35, cierreAlEco: 0.7,
      melodiaAlEco: 0.4, filtro: 0.3, bajoAlUno: 0.3, cintaConEspiral: 0.6, cintaSola: 0.15, skankAlMuelle: 0.15, tono: 0.3, sirena: 0.2,
      muelle: 0.25, golpeAlEco: 0.35, reves: 0.35 },
    // Reggae: la banda casi siempre entera (una frase pelada de vez en cuando), sin montaje por capas en la intro.
    reggae: { pesos: {
      intro: { todo: 5, riddim: 1 }, groove: { todo: 7, riddim: 1, esqueleto: 1 }, build: { todo: 4, sinBajo: 1 },
      peak: { todo: 9, esqueleto: 1 }, break: { riddim: 2, hondo: 1, todo: 2 }, outro: { todo: 4, riddim: 1, hondo: 1 },
    }, forma: false, pasoDeLaCaja: 8, pasoDelSkank: 12, ventanaDelSkank: 1, espiral: 0.2, cierreAlEco: 0.45, melodiaAlEco: 0.2,
    filtro: 0.15, bajoAlUno: 0.15, cintaConEspiral: 0.4, cintaSola: 0.05, skankAlMuelle: 0.1, tono: 0.15, sirena: 0.05,
    muelle: 0.15, golpeAlEco: 0.2, reves: 0.15 },
    // Techno deep-dub: el acorde se va en ecos (ventana de un tiempo: el stab cae donde quiera, no en el contratiempo del
    // skank), la palmada del 4 al revés y la cinta que se frena al cerrar frase. Sin tomas: la pista no se corta.
    techno: { pesos: null, forma: false, pasoDeLaCaja: 12, pasoDelSkank: 12, ventanaDelSkank: 4, espiral: 0.2, cierreAlEco: 0.45,
      melodiaAlEco: 0.15, filtro: 0, bajoAlUno: 0, cintaConEspiral: 0.6, cintaSola: 0.12, skankAlMuelle: 0, tono: 0.3, sirena: 0,
      muelle: 0, golpeAlEco: 0.3, reves: 0.2 },
  };
  // LOS NIVELES DEL MÓVIL (12-24): fuera del dub la pista no se corta sola —en techno o house, quitar el bombo sin avisar
  // suena a fallo—, así que «suave» y «medio» son eco, muelle y cinta. «A tope» sí pela la banda alguna frase, sin tocar
  // nunca el bombo ni el bajo. `pasoDeLaCaja` es un accesor: la caja cae en sitios distintos según el género y se aprende.
  const conLaCajaAprendida = (nivel) => Object.defineProperty(Object.assign({ forma: false, pasoDelSkank: 12, ventanaDelSkank: 4, skankAlMuelle: 0 }, nivel),
    'pasoDeLaCaja', { get: () => { const pasos = pasosDeLaCaja(); return pasos.length ? pasos[pasos.length - 1] : 12; } });
  const NIVELES_DEL_MANDO = [null,
    conLaCajaAprendida({ pesos: null, espiral: 0.1, cierreAlEco: 0.35, melodiaAlEco: 0.2, filtro: 0, bajoAlUno: 0, cintaConEspiral: 0.4,
      cintaSola: 0.05, tono: 0.2, sirena: 0, muelle: 0.1, golpeAlEco: 0.2, reves: 0.12 }),
    conLaCajaAprendida({ pesos: null, espiral: 0.2, cierreAlEco: 0.55, melodiaAlEco: 0.35, filtro: 0, bajoAlUno: 0.1, cintaConEspiral: 0.6,
      cintaSola: 0.12, tono: 0.3, sirena: 0, muelle: 0.2, golpeAlEco: 0.35, reves: 0.25 }),
    conLaCajaAprendida({ pesos: {
      intro: { todo: 1 }, groove: { todo: 5, esqueleto: 2, riddim: 2 }, build: { todo: 1 },
      peak: { todo: 8, esqueleto: 1 }, break: { todo: 3, riddim: 1 }, outro: { todo: 3, riddim: 1 },
    }, espiral: 0.3, cierreAlEco: 0.7, melodiaAlEco: 0.45, filtro: 0.2, bajoAlUno: 0.2, cintaConEspiral: 0.6, cintaSola: 0.2, tono: 0.3,
    sirena: 0.1, muelle: 0.25, golpeAlEco: 0.45, reves: 0.35 }),
  ];
  const CARAS_DE_REGGAE_CON_TECNICO = /^(roots|dub)$/;

  /** Una mezcla en curso o un cambio de género en marcha: la mesa se queda quieta y entera. */
  function hayMezcla() {
    const st = window.state || {};
    const segundo = String(st.autoComposerSecondaryGenre || 'none');
    return (segundo !== 'none' && (Number(st.autoComposerGenreBlend) || 0) > 0.001) || Boolean(st.autoComposerPendingGenre);
  }

  /** El perfil que toca ahora, o null (la mesa quieta): el del género y, si no trae, el nivel que haya puesto el móvil. */
  function perfilActivo() {
    if (ajustes.activo === false || hayMezcla()) return null;
    return perfilDelGenero() || (sePuedeDesdeElMando() ? NIVELES_DEL_MANDO[mesa.nivel] : null);
  }

  function perfilDelGenero() {
    const st = window.state || {};
    const genero = String(st.autoComposerGenre || '').toLowerCase();
    if (genero === 'reggae' && st.autoComposerDubMode === true) return PERFILES.dub;
    // La cara con el accesor (null si la receta es de otro género: durante un cambio, nada de mesa).
    const cara = String(window.getActiveSongRecipe?.()?.name || '').toLowerCase();
    if (genero === 'reggae' && ajustes.reggae !== false && CARAS_DE_REGGAE_CON_TECNICO.test(cara)) return PERFILES.reggae;
    if (genero === 'techno' && ajustes.technoDeepDub !== false && cara === 'deep-dub') return PERFILES.techno;
    return null;
  }
  let perfil = PERFILES.dub;   // el de este paso (paso() lo fija antes de cualquier gesto)

  /** ¿Está callando (o puede callar) pistas? Lo pregunta el lazo de sonoridad para no empujar en el hueco: el técnico del
   *  móvil que solo echa ecos no cuenta, porque encenderlo cambiaría el volumen de la canción. */
  function activo() {
    const deAhora = perfilActivo();
    return (deAhora !== null && !(NIVELES_DEL_MANDO.includes(deAhora) && !deAhora.pesos)) || mesa.base;
  }

  function grupoDePista(pista) {
    const nombre = String(pista || '').toLowerCase();
    for (const [grupo, patron] of Object.entries(GRUPOS)) if (patron.test(nombre)) return grupo;
    return null;
  }

  /** Cada canal que suena ahora con su asa de corte y el nodo de donde sale el envío al eco. */
  function canalesDelContexto(contexto) {
    const lista = [];
    const delMixer = window.channels || {};
    for (const [pista, canal] of Object.entries(delMixer)) {
      if (!canal || !canal.sidechainGain || canal.sidechainGain.context !== contexto) continue;
      lista.push({ pista, corte: canal.sidechainGain.gain, salida: canal.pan || canal.sidechainGain });
    }
    if (typeof window.canalesMelodicosActivos === 'function') {
      let melodicos = [];
      try { melodicos = window.canalesMelodicosActivos({ todos: true }) || []; } catch (error) { melodicos = []; window.RedDeFallos?.avisar(error, 'canales melódicos para el técnico de dub'); }
      for (const canal of melodicos) {
        if (!canal || !canal.gain || canal.gain.context !== contexto) continue;
        lista.push({ pista: canal.__pista, corte: canal.gain.gain, salida: canal.fader || canal.filter, filtro: canal.filter });
      }
    }
    if (mesa.dejarDeEscuchar) lista.push(...(window.TecnicoDeDub.golpesReales?.sumas(contexto) || []));
    return lista;
  }

  // LA CINTA NO PUEDE DAR GANANCIA (2026-12-15, el usuario: «hay algún sonido que se queda como un bucle a veces»). La
  // primera curva era tanh(1,6·x)/tanh(1,6): con señal baja multiplica por 1,73, así que la realimentación de 0,52 era en
  // realidad 0,9 por vuelta (colas de decenas de segundos) y la espiral de 0,8 era 1,38 — el eco crecía y se quedaba
  // girando. Pendiente 1 en el centro: la realimentación es la que dice el número y la cinta solo redondea los picos.
  function curvaDeCinta(muestras) {
    const curva = new Float32Array(muestras);
    for (let indice = 0; indice < muestras; indice += 1) {
      const x = (indice / (muestras - 1)) * 2 - 1;
      curva[indice] = Math.tanh(x);
    }
    return curva;
  }

  /** Respuesta del muelle: ruido que se apaga con un chirrido descendente y el rebote metálico de los muelles. */
  function respuestaDelMuelle(contexto) {
    const segundos = 1.6;
    const largo = Math.floor(contexto.sampleRate * segundos);
    const respuesta = contexto.createBuffer(2, largo, contexto.sampleRate);
    for (let canal = 0; canal < 2; canal += 1) {
      const datos = respuesta.getChannelData(canal);
      let fase = 0;
      for (let indice = 0; indice < largo; indice += 1) {
        const tiempo = indice / contexto.sampleRate;
        const caida = Math.exp(-tiempo * 3.2);
        // El «boing»: un tono que baja de ~2,4 kHz a ~300 Hz y rebota cada ~37 ms (la ida y vuelta del muelle).
        fase += (2 * Math.PI * (300 + 2100 * Math.exp(-tiempo * 9))) / contexto.sampleRate;
        const rebote = 0.55 + 0.45 * Math.cos((2 * Math.PI * tiempo) / (0.037 + canal * 0.004));
        datos[indice] = caida * (0.5 * Math.sin(fase) * rebote + 0.5 * (AzarDeAudio.tirar() * 2 - 1) * caida);
      }
    }
    return respuesta;
  }

  /** `destinoPropio`: la radio no sale por los buses del motor (mando-tecnico-en-la-radio.js). */
  function busDelTecnico(contexto, destinoPropio) {
    let bus = busPorContexto.get(contexto);
    if (bus) return bus;
    const destino = destinoPropio || (typeof window.busDelContexto === 'function' ? window.busDelContexto(contexto, window.musicBus, window.masterBus) : null);
    if (!destino) return null;
    try {
      const entradaDelEco = contexto.createGain();
      const retardo = contexto.createDelay(3);
      const realimentacion = contexto.createGain();
      realimentacion.gain.value = ajustes.realimentacion;
      // Cada vuelta pierde graves (no embarra al bajo, que es el rey) y agudos (la cinta se oscurece y se aleja).
      const pasaAltos = contexto.createBiquadFilter();
      pasaAltos.type = 'highpass'; pasaAltos.frequency.value = 220;
      const pasaBajos = contexto.createBiquadFilter();
      pasaBajos.type = 'lowpass'; pasaBajos.frequency.value = 2600;
      const cinta = contexto.createWaveShaper();
      cinta.curve = curvaDeCinta(1024);
      entradaDelEco.connect(retardo);
      retardo.connect(pasaAltos); pasaAltos.connect(pasaBajos); pasaBajos.connect(cinta);
      cinta.connect(realimentacion); realimentacion.connect(retardo);
      const salidaDelEco = contexto.createGain();
      salidaDelEco.gain.value = ajustes.nivelDelEco;
      // El retorno se pasea despacio de un lado a otro (~una vuelta cada 25 s): el eco viaja por la sala del sound system.
      const paseo = contexto.createStereoPanner();
      const vaivenDelPaseo = contexto.createOscillator();
      vaivenDelPaseo.frequency.value = 0.04;
      const anchoDelPaseo = contexto.createGain();
      anchoDelPaseo.gain.value = 0.6;
      vaivenDelPaseo.connect(anchoDelPaseo); anchoDelPaseo.connect(paseo.pan); vaivenDelPaseo.start();
      cinta.connect(salidaDelEco); salidaDelEco.connect(paseo); paseo.connect(destino);
      const entradaDelMuelle = contexto.createGain();
      const muelle = contexto.createConvolver();
      muelle.buffer = respuestaDelMuelle(contexto);
      const salidaDelMuelle = contexto.createGain();
      salidaDelMuelle.gain.value = ajustes.nivelDelMuelle;
      entradaDelMuelle.connect(muelle); muelle.connect(salidaDelMuelle); salidaDelMuelle.connect(destino);
      // El muelle también va al eco: el «plof» que se repite es medio gesto del dub.
      salidaDelMuelle.connect(entradaDelEco);
      // El revés: entrada fija; la convolución que cuelga de ella se rehace si cambia el tempo (revesDelBus).
      const entradaDelReves = contexto.createGain();
      bus = { entradaDelEco, retardo, realimentacion, tonoDelEco: pasaBajos, entradaDelMuelle, entradaDelReves, reves: null, destino };
      busPorContexto.set(contexto, bus);
      return bus;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'montar el bus del técnico de dub');
      return null;
    }
  }

  /** Envío post-fader de un canal a una entrada del técnico (eco o muelle): nace a 0. */
  function envioDe(canal, entrada, clave) {
    let porEntrada = envioPorNodo.get(canal.salida);
    if (!porEntrada) { porEntrada = {}; envioPorNodo.set(canal.salida, porEntrada); }
    if (porEntrada[clave]) return porEntrada[clave];
    const envio = canal.salida.context.createGain();
    envio.gain.value = 0;
    canal.salida.connect(envio);
    envio.connect(entrada);
    porEntrada[clave] = envio;
    return envio;
  }

  function sortearToma(fase) {
    if (!perfil.pesos) return 'todo';
    const pesos = perfil.pesos[fase] || perfil.pesos.groove;
    const anteriorSinBajo = (TOMAS[estado.toma] || []).includes('bajo');
    const candidatas = Object.entries(pesos).filter(([toma]) => {
      if (toma !== 'todo' && toma === estado.toma) return false;          // no repetir la misma mesa
      if (anteriorSinBajo && (TOMAS[toma] || []).includes('bajo')) return false;   // el bajo vuelve
      if (toma === 'skankSolo' && estado.toma === 'skankSolo') return false;
      return true;
    });
    const total = candidatas.reduce((suma, [, peso]) => suma + peso, 0);
    let dado = Math.random() * total;
    for (const [toma, peso] of candidatas) { dado -= peso; if (dado <= 0) return toma; }
    return 'todo';
  }

  /** Lleva cada canal a lo que pide la toma, en el `cuando` exacto (solo los que cambian). Con `reafirmar` (en cada
   *  uno) vuelve a bajar los que deben estar callados: otro escritor de esa ganancia pudo devolverlos a 1 (medido 12-14:
   *  el corte de graves de production-fx devolvía el bajo en mitad de la toma «sin bajo»). */
  function aplicarToma(canales, toma, cuando, reafirmar, duracionPaso) {
    const callar = new Set(TOMAS[toma] || []);
    // NO TODO EN SECO (12-15): a veces el skank y las teclas vuelven subiendo el fader durante un tiempo.
    const fundido = estado.fundidoDeVuelta && Number(duracionPaso) > 0 ? duracionPaso * 4 / 3 : 0.004;
    for (const canal of canales) {
      const grupo = grupoDePista(canal.pista);
      if (!grupo) continue;
      const objetivo = callar.has(grupo) ? 0 : 1;
      const estaCallado = callados.has(canal.corte);
      if ((objetivo === 0) === estaCallado && !(reafirmar && objetivo === 0)) continue;
      try {
        canal.corte.cancelScheduledValues(cuando);
        const vuelveFundiendo = objetivo === 1 && estaCallado && /^(skank|teclas)$/.test(grupo);
        canal.corte.setTargetAtTime(objetivo, cuando, vuelveFundiendo ? fundido : 0.004);
        if (objetivo === 0) callados.add(canal.corte); else callados.delete(canal.corte);
        if ((objetivo === 0) !== estaCallado) estado.cortes += 1;
      } catch (error) { window.RedDeFallos?.avisar(error, 'el corte del técnico de dub'); }
    }
  }

  function devolverTodo(cuando) {
    for (const parametro of callados) {
      try { parametro.cancelScheduledValues(cuando); parametro.setTargetAtTime(1, cuando, 0.01); } catch (error) { window.RedDeFallos?.avisar(error, 'devolver un canal del técnico de dub'); }
    }
    callados.clear();
    estado.toma = 'todo';
  }

  /** Abre el envío de un canal justo en un golpe y lo cierra un paso después: solo ese golpe se va en ecos. */
  function lanzarAlEco(canal, entrada, clave, cuando, duracionPaso, pasosAbierto = 1) {
    try {
      const envio = envioDe(canal, entrada, clave);
      envio.gain.setValueAtTime(0, Math.max(0, cuando - 0.004));
      envio.gain.linearRampToValueAtTime(0.9, cuando);
      envio.gain.setValueAtTime(0.9, cuando + duracionPaso * (pasosAbierto - 0.2));
      envio.gain.linearRampToValueAtTime(0, cuando + duracionPaso * (pasosAbierto - 0.05));
      return true;
    } catch (error) { window.RedDeFallos?.avisar(error, 'el eco del técnico de dub'); return false; }
  }

  // El paso de la caja va en el perfil: en las ramas de reggae-idiom (one drop, steppers, rockers) cae en el 3 (paso 8);
  // en techno, la palmada del 4 (paso 12).

  /** El último compás de la frase: el técnico lanza lo que se va a callar (o el skank) al eco. */
  function gestosDelCierre(contexto, bus, canales, inicioDelCompas, duracionPaso, tomaSiguiente) {
    const seVan = new Set(TOMAS[tomaSiguiente] || []);
    const deGrupo = (grupo) => canales.filter((canal) => grupoDePista(canal.pista) === grupo && !callados.has(canal.corte));
    // La espiral: antes de que vuelva la banda entera, el eco crece y se come el compás; en el uno se recoge.
    // Sin tomas (techno) la espiral no espera a que vuelva la banda: sale sola al cerrar alguna frase.
    if ((tomaSiguiente === 'todo' && estado.toma !== 'todo' || !perfil.pesos) && Math.random() < perfil.espiral) {
      const parametro = bus.realimentacion.gain;
      parametro.cancelScheduledValues(inicioDelCompas);
      parametro.setTargetAtTime(ajustes.realimentacionEspiral, inicioDelCompas, 0.5);
      parametro.setTargetAtTime(ajustes.realimentacion, inicioDelCompas + duracionPaso * pasosDelCompas(), 0.15);
      estado.gestos.push('espiral');
      apuntarLoUltimo('espiral', inicioDelCompas);
    }
    if (Math.random() < perfil.cierreAlEco) {
      const ecosAntes = estado.ecos;
      // Lo que se va a callar se despide en el eco; si no se va nada, la caja o el skank.
      const grupo = seVan.has('caja') ? 'caja' : (seVan.has('skank') ? 'skank' : (Math.random() < 0.5 ? 'caja' : 'skank'));
      const pasoDelGolpe = grupo === 'caja' ? perfil.pasoDeLaCaja : (perfil.ventanaDelSkank > 1 ? perfil.pasoDelSkank : 14);
      const pasosAbierto = grupo === 'caja' ? 1 : perfil.ventanaDelSkank;
      for (const canal of deGrupo(grupo)) {
        if (lanzarAlEco(canal, bus.entradaDelEco, 'eco', inicioDelCompas + pasoDelGolpe * duracionPaso, duracionPaso, pasosAbierto)) estado.ecos += 1;
      }
      if (estado.ecos > ecosAntes) apuntarLoUltimo('eco', inicioDelCompas + pasoDelGolpe * duracionPaso);
    }
    // EL FINAL DE LA FRASE DE LA MELODÍA, AL ECO (12-15): la melódica o los metales del dub dejan su última frase
    // repitiéndose en el hueco. El envío se abre los dos últimos tiempos, no un golpe: lo que caiga ahí se va.
    if (Math.random() < perfil.melodiaAlEco) {
      const ecosAntes = estado.ecos;
      for (const canal of deGrupo('melodia')) {
        if (lanzarAlEco(canal, bus.entradaDelEco, 'eco', inicioDelCompas + (pasosDelCompas() / 2) * duracionPaso, duracionPaso, pasosDelCompas() / 2)) estado.ecos += 1;
      }
      estado.gestos.push('melodia-al-eco');
      if (estado.ecos > ecosAntes) apuntarLoUltimo('melodia', inicioDelCompas + (pasosDelCompas() / 2) * duracionPaso);
    }
    // Filtro que se cierra sobre la banda antes de devolverla: el uno siguiente la abre de golpe.
    if (tomaSiguiente === 'todo' && estado.toma !== 'todo' && Math.random() < perfil.filtro) {
      for (const canal of canales) {
        if (!canal.filtro || !/^(skank|teclas)$/.test(grupoDePista(canal.pista) || '')) continue;
        const frecuencia = canal.filtro.frequency;
        try {
          frecuencia.cancelScheduledValues(inicioDelCompas);
          frecuencia.setValueAtTime(20000, inicioDelCompas);
          frecuencia.exponentialRampToValueAtTime(450, inicioDelCompas + duracionPaso * (pasosDelCompas() - 1));
          frecuencia.setValueAtTime(20000, inicioDelCompas + duracionPaso * pasosDelCompas());
        } catch (error) { window.RedDeFallos?.avisar(error, 'el filtro del técnico de dub'); }
      }
      estado.gestos.push('filtro');
      apuntarLoUltimo('filtro', inicioDelCompas);
    }
  }

  /** El acorde del skank del uno de la frase, con un golpe de muelle (el «chank» que rebota). */
  function skankAlMuelle(bus, canales, inicioDelCompas, duracionPaso) {
    const muellesAntes = estado.muelles;
    for (const canal of canales) {
      if (grupoDePista(canal.pista) !== 'skank' || callados.has(canal.corte)) continue;
      if (lanzarAlEco(canal, bus.entradaDelMuelle, 'muelle', inicioDelCompas + 2 * duracionPaso, duracionPaso)) estado.muelles += 1;
    }
    if (estado.muelles > muellesAntes) apuntarLoUltimo('muelle', inicioDelCompas + 2 * duracionPaso);
  }

  /** Golpe de muelle en la caja de uno de los compases de en medio. */
  function golpeDeMuelle(bus, canales, inicioDelCompas, duracionPaso) {
    const pasoDelGolpe = perfil.pasoDeLaCaja;
    const muellesAntes = estado.muelles;
    for (const canal of canales) {
      if (grupoDePista(canal.pista) !== 'caja' || callados.has(canal.corte)) continue;
      if (lanzarAlEco(canal, bus.entradaDelMuelle, 'muelle', inicioDelCompas + pasoDelGolpe * duracionPaso, duracionPaso)) estado.muelles += 1;
    }
    if (estado.muelles > muellesAntes) apuntarLoUltimo('muelle', inicioDelCompas + pasoDelGolpe * duracionPaso);
  }

  // LA SIRENA DE DUB (2026-12-18, el usuario: «queda un poco cutre»). Era un triángulo que subía y bajaba con vibrato: un
  // silbido de sinte, no la cajita del sound system. La de verdad es una onda CUADRADA (un temporizador) a la que otro
  // oscilador lento le mueve la altura, y lo que se reconoce es la FORMA de ese lento y cómo el operador le gira la
  // velocidad: el aullido que se acelera, los dos tonos que se alternan, el «piu piu» que cae y se frena. Suena UN compás,
  // el operador suelta el botón de golpe y el segundo compás es del eco. Los ciclos van a tempo (por compás) y los tres
  // gestos rotan por canción y por vez: una sirena idéntica en todas las canciones se vuelve muletilla.
  const GESTOS_DE_LA_SIRENA = [
    { nombre: 'aullido', forma: 'triangle', centroHz: 760, cents: 480, ciclosPorCompas: [2, 8] },
    { nombre: 'dos-tonos', forma: 'square', centroHz: 880, cents: 350, ciclosPorCompas: [4, 8], afinado: true },   // ±350 cents: tónica y quinta
    { nombre: 'caida', forma: 'sawtooth', centroHz: 980, cents: -850, ciclosPorCompas: [8, 3] },   // cents negativos: cada diente CAE
  ];
  const CORTE_DE_LA_SIRENA_HZ = 2600;   // la cuadrada sin filtrar raspa; por la cajita sale redonda y nasal
  const SIRENA_SECA = 0.4;              // de su nivel: «metida sobre todo en el eco»
  const NIVEL_DE_LA_CUADRADA = 0.65;    // al mismo nivel la cuadrada lleva ~5 dB más que el triángulo de antes (medido offline)

  /**
   * La tónica de la canción en la octava más cercana a `hz`. Los barridos no necesitan afinarse (no se paran en ninguna
   * nota), pero los dos tonos SÍ se paran: sueltos caían a un cuarto de tono de la tonalidad (medido sobre un dub en mi
   * menor: 719 y 1077 Hz, entre fa y fa♯) y eso se oye desafinado, no «de sound system».
   */
  function tonicaCercaDe(hz) {
    const raiz = Number((window.state || {}).autoComposerPhraseRoot);
    if (!Number.isFinite(raiz)) return hz;
    const tonica = 440 * Math.pow(2, (raiz - 69) / 12);
    return tonica * Math.pow(2, Math.round(Math.log2(hz / tonica)));
  }

  /** La sirena del técnico: un compás de cajita de sound system y un compás de su eco. */
  function sirena(contexto, bus, cuando, duracionPaso) {
    try {
      const compas = duracionPaso * pasosDelCompas();
      const suelta = cuando + compas;
      const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
      const gesto = GESTOS_DE_LA_SIRENA[(cancion + estado.sirenas) % GESTOS_DE_LA_SIRENA.length];
      const oscilador = contexto.createOscillator();
      oscilador.type = 'square';
      // Afinado: el tono grave es la tónica y el agudo su quinta (el centro queda a media quinta de la tónica).
      oscilador.frequency.value = gesto.afinado ? tonicaCercaDe(gesto.centroHz / Math.pow(2, gesto.cents / 1200)) * Math.pow(2, gesto.cents / 1200) : gesto.centroHz;
      const vaiven = contexto.createOscillator();
      vaiven.type = gesto.forma;
      vaiven.frequency.setValueAtTime(gesto.ciclosPorCompas[0] / compas, cuando);
      vaiven.frequency.exponentialRampToValueAtTime(gesto.ciclosPorCompas[1] / compas, suelta);
      const profundidad = contexto.createGain();
      profundidad.gain.value = gesto.cents;   // sobre detune: el vaivén se oye igual de ancho arriba que abajo
      vaiven.connect(profundidad); profundidad.connect(oscilador.detune);
      const cajita = contexto.createBiquadFilter();
      cajita.type = 'lowpass'; cajita.frequency.value = CORTE_DE_LA_SIRENA_HZ; cajita.Q.value = 2.2;
      const boton = contexto.createGain();
      boton.gain.setValueAtTime(0, cuando);
      boton.gain.linearRampToValueAtTime(1, cuando + 0.008);
      boton.gain.setValueAtTime(1, suelta - 0.02);
      boton.gain.linearRampToValueAtTime(0, suelta);
      const seca = contexto.createGain();
      seca.gain.value = ajustes.nivelDeLaSirena * NIVEL_DE_LA_CUADRADA * SIRENA_SECA;
      const alEco = contexto.createGain();
      alEco.gain.value = ajustes.nivelDeLaSirena * NIVEL_DE_LA_CUADRADA;
      oscilador.connect(cajita); cajita.connect(boton);
      boton.connect(seca); seca.connect(bus.destino);
      boton.connect(alEco); alEco.connect(bus.entradaDelEco);
      oscilador.start(cuando); vaiven.start(cuando);
      oscilador.stop(suelta + 0.05); vaiven.stop(suelta + 0.05);
      oscilador.onended = () => {
        try { for (const nodo of [profundidad, cajita, boton, seca, alEco]) nodo.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'soltar la sirena del técnico de dub'); }
      };
      estado.sirenas += 1;
      estado.ultimaSirena = gesto.nombre;
    } catch (error) { window.RedDeFallos?.avisar(error, 'la sirena del técnico de dub'); }
  }

  function pasosDelCompas() { return Number(window.STEPS) || 16; }

  /** La toma que pide la forma de la canción (montaje de la intro, desmontaje del outro), o null para sortear. */
  function tomaDeLaForma(fase) {
    if (fase === 'intro') return MONTAJE_DE_LA_INTRO[Math.min(estado.frasesEnLaFase, MONTAJE_DE_LA_INTRO.length - 1)];
    if (fase === 'outro') return DESMONTAJE_DEL_OUTRO[Math.min(estado.frasesEnLaFase, DESMONTAJE_DEL_OUTRO.length - 1)];
    return null;
  }

  /** EL BAJO VUELVE EN EL UNO (12-15): en el cierre de frase el bajo calla los dos últimos tiempos y entra de golpe en el
   *  uno siguiente, el gesto más dub que hay. Solo si suena ahora y sigue sonando en la toma siguiente. */
  function elBajoVuelveEnElUno(canales, tomaSiguiente, inicioDelCompas, duracionPaso) {
    if ((TOMAS[estado.toma] || []).includes('bajo') || (TOMAS[tomaSiguiente] || []).includes('bajo')) return;
    const mitad = inicioDelCompas + duracionPaso * pasosDelCompas() / 2;
    const elUno = inicioDelCompas + duracionPaso * pasosDelCompas();
    for (const canal of canales) {
      if (grupoDePista(canal.pista) !== 'bajo' || callados.has(canal.corte)) continue;
      try {
        canal.corte.cancelScheduledValues(mitad);
        canal.corte.setTargetAtTime(0, mitad, 0.004);
        canal.corte.setTargetAtTime(1, elUno, 0.004);
      } catch (error) { window.RedDeFallos?.avisar(error, 'el bajo al uno del técnico de dub'); }
    }
    estado.bajoAlUno += 1;
    estado.gestos.push('bajo-al-uno');
    apuntarLoUltimo('bajo', mitad);
  }

  /** EL TONO DE LA CINTA (12-15): el filtro dentro del lazo del eco se cierra y se vuelve a abrir en dos compases. */
  function girarElTonoDelEco(bus, cuando, duracionPaso) {
    if (!bus.tonoDelEco) return;
    const compas = duracionPaso * pasosDelCompas();
    const frecuencia = bus.tonoDelEco.frequency;
    try {
      frecuencia.cancelScheduledValues(cuando);
      frecuencia.setValueAtTime(2600, cuando);
      frecuencia.exponentialRampToValueAtTime(700, cuando + compas);
      frecuencia.exponentialRampToValueAtTime(2600, cuando + compas * 2);
      estado.tonoGirado += 1;
      apuntarLoUltimo('tono', cuando);
    } catch (error) { window.RedDeFallos?.avisar(error, 'el tono del eco del técnico de dub'); }
  }

  // MÁS MESA (12-15, el usuario: «echo de menos más efectos tipo revert, eco y demás, que no se aprecian mucho»).

  /** Respuesta AL REVÉS: ruido algo oscuro que CRECE durante `segundos` y se corta en seco (6 ms, sin clic). */
  function respuestaAlReves(contexto, segundos) {
    const largo = Math.max(1, Math.floor(contexto.sampleRate * segundos));
    const respuesta = contexto.createBuffer(2, largo, contexto.sampleRate);
    const finDelCorte = contexto.sampleRate * 0.006;
    for (let canal = 0; canal < 2; canal += 1) {
      const datos = respuesta.getChannelData(canal);
      let ruidoOscuro = 0;
      for (let indice = 0; indice < largo; indice += 1) {
        const subida = Math.exp(((indice / contexto.sampleRate) - segundos) * (5 / segundos));
        ruidoOscuro += 0.35 * ((AzarDeAudio.tirar() * 2 - 1) - ruidoOscuro);
        datos[indice] = subida * Math.min(1, (largo - indice) / finDelCorte) * ruidoOscuro;
      }
    }
    return respuesta;
  }

  /** La convolución al revés del bus, de UN COMPÁS exacto: un golpe enviado en el paso p sube y se corta justo en el
   *  paso p del compás siguiente. Se rehace (y se suelta la vieja) cuando el tempo cambia más de 10 ms por compás. */
  function revesDelBus(bus, contexto, segundosDelCompas) {
    if (bus.reves && Math.abs(bus.reves.segundos - segundosDelCompas) < 0.01) return bus.reves;
    try {
      if (bus.reves) { bus.entradaDelReves.disconnect(); const viejo = bus.reves; setTimeout(() => { try { viejo.salida.disconnect(); } catch (error) { window.RedDeFallos?.avisar(error, 'soltar el revés viejo del técnico de dub'); } }, 6000); }
      const convolucion = contexto.createConvolver();
      convolucion.buffer = respuestaAlReves(contexto, segundosDelCompas);
      const salida = contexto.createGain();
      salida.gain.value = ajustes.nivelDelReves;
      bus.entradaDelReves.connect(convolucion); convolucion.connect(salida); salida.connect(bus.destino);
      bus.reves = { segundos: segundosDelCompas, salida };
      return bus.reves;
    } catch (error) { window.RedDeFallos?.avisar(error, 'el revés del técnico de dub'); return null; }
  }

  /** LA CAJA AL REVÉS: la caja del penúltimo compás va al revés y su soplido sube hasta la caja del último compás. */
  function cajaAlReves(contexto, bus, canales, inicioDelCompas, duracionPaso) {
    if (!revesDelBus(bus, contexto, duracionPaso * pasosDelCompas())) return;
    let lanzados = 0;
    for (const canal of canales) {
      if (grupoDePista(canal.pista) !== 'caja' || callados.has(canal.corte)) continue;
      if (lanzarAlEco(canal, bus.entradaDelReves, 'reves', inicioDelCompas + perfil.pasoDeLaCaja * duracionPaso, duracionPaso)) lanzados += 1;
    }
    if (lanzados) { estado.reves += 1; estado.gestos.push('reves'); apuntarLoUltimo('reves', inicioDelCompas + perfil.pasoDeLaCaja * duracionPaso); }
  }

  /** LA CINTA QUE SE FRENA: en el último compás el tiempo del eco se estira un 50 %: lo que gira en el lazo baja de tono
   *  como una cinta que pierde velocidad, y en el uno vuelve de golpe (el chirrido de vuelta también es del género). */
  function frenarLaCinta(bus, inicioDelCompas, duracionPaso, pasosDelEco = pasosDelEcoDeLaCancion()) {
    const compas = duracionPaso * pasosDelCompas();
    const base = Math.min(2.9, duracionPaso * pasosDelEco);
    const tiempo = bus.retardo.delayTime;
    try {
      tiempo.cancelScheduledValues(inicioDelCompas);
      tiempo.setValueAtTime(base, inicioDelCompas);
      tiempo.linearRampToValueAtTime(Math.min(2.95, base * 1.5), inicioDelCompas + compas);
      tiempo.setTargetAtTime(base, inicioDelCompas + compas, 0.04);
      estado.cintaLibreDesde = inicioDelCompas + compas + 0.2;   // hasta entonces, paso() no le toca el tiempo
      estado.cintaFrenada += 1;
      estado.gestos.push('cinta-frenada');
    } catch (error) { window.RedDeFallos?.avisar(error, 'la cinta frenada del técnico de dub'); }
    return estado.cintaLibreDesde;
  }

  /** UN GOLPE AL ECO A MITAD DE FRASE: el skank del contratiempo (paso 12) o la caja; antes el eco solo salía en el cierre. */
  function golpeAlEco(bus, canales, inicioDelCompas, duracionPaso) {
    const grupo = Math.random() < 0.6 ? 'skank' : 'caja';
    const pasoDelGolpe = grupo === 'skank' ? perfil.pasoDelSkank : perfil.pasoDeLaCaja;
    const pasosAbierto = grupo === 'skank' ? perfil.ventanaDelSkank : 1;
    const ecosAntes = estado.ecos;
    for (const canal of canales) {
      if (grupoDePista(canal.pista) !== grupo || callados.has(canal.corte)) continue;
      if (lanzarAlEco(canal, bus.entradaDelEco, 'eco', inicioDelCompas + pasoDelGolpe * duracionPaso, duracionPaso, pasosAbierto)) estado.ecos += 1;
    }
    if (estado.ecos > ecosAntes) apuntarLoUltimo('eco', inicioDelCompas + pasoDelGolpe * duracionPaso);
  }

  // EL ECO DE CADA CANCIÓN (12-15): casi siempre la corchea con puntillo (3 pasos), el reloj del dub; algunas canciones
  // en negra (4) o en negra con puntillo (6), como un técnico que cambia el tiempo de la cinta. Fijo dentro de la canción.
  const PASOS_DEL_ECO = [3, 3, 3, 3, 3, 3, 3, 4, 4, 6];
  function pasosDelEcoDeLaCancion() {
    const cancion = Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
    return PASOS_DEL_ECO[(cancion * 7 + 3) % PASOS_DEL_ECO.length];
  }

  function duracionDePaso() {
    if (typeof window.stepDuration === 'function') {
      const segundos = Number(window.stepDuration());
      if (Number.isFinite(segundos) && segundos > 0) return segundos;
    }
    return 60 / (Number((window.state || {}).bpm) || 75) / 4;
  }

  function compasDeLaCancion(pasoAbsoluto, pasosPorCompas) {
    try {
      const compas = Number(window.PlanDeCancion?.barActual?.());
      if (Number.isFinite(compas) && compas >= 0) return compas;
    } catch (error) { window.RedDeFallos?.avisar(error, 'compás de la canción para el técnico de dub'); }
    return Math.floor((Number(pasoAbsoluto) || 0) / pasosPorCompas);
  }

  /** Cada paso del secuenciador (directo y offline). En el paso 0 decide; en todos, alinea los canales nuevos. */
  function paso(numeroDePaso, cuando, pasoAbsoluto) {
    const contexto = window.audioCtx;
    if (!contexto) return;
    const perfilDeAhora = perfilActivo();
    const conElMando = sePuedeDesdeElMando() && hayTrabajoDelMando();
    if (mesa.dejarDeEscuchar) pasoDeAhora = { numero: numeroDePaso, cuando, duracion: duracionDePaso(), compas: pasoDeAhora.compas + (numeroDePaso === 0 ? 1 : 0) };
    if (!perfilDeAhora && !conElMando) { if (callados.size) devolverTodo(cuando); estado.frase = -1; return; }
    if (perfilDeAhora) perfil = perfilDeAhora;
    const bus = busDelTecnico(contexto);
    if (!bus) return;
    const pasosPorCompas = pasosDelCompas();
    const duracion = duracionDePaso();
    // A tempo, por canción; mientras la cinta está frenada, el tiempo del eco es del gesto.
    // (un reloj que vuelve atrás —contexto nuevo, render offline— no deja la cinta bloqueada: más de 10 s = otro reloj)
    if (cuando >= estado.cintaLibreDesde || estado.cintaLibreDesde - cuando > 10) bus.retardo.delayTime.setTargetAtTime(Math.min(2.9, duracion * pasosDelEcoDeLaCancion()), cuando, 0.05);
    const canales = canalesDelContexto(contexto);
    if (conElMando) tocarLoPedido(contexto, bus, canales, numeroDePaso, cuando, duracion);
    if (!perfilDeAhora) {   // solo lo que pide el móvil: la banda entera o la base sola
      estado.frase = -1; estado.toma = 'todo';
      aplicarToma(canales, tomaDeLaMesa(), cuando, numeroDePaso === 0, duracion);
      return;
    }
    if (numeroDePaso !== 0) { aplicarToma(canales, tomaDeLaMesa(), cuando, false, duracion); return; }
    const compas = compasDeLaCancion(pasoAbsoluto, pasosPorCompas);
    if (compas === estado.ultimoCompas) return;
    estado.ultimoCompas = compas;
    const fase = String((window.state || {}).autoComposerMacroPhase || 'groove').toLowerCase();
    const enLaFrase = ((compas % ajustes.compasesPorFrase) + ajustes.compasesPorFrase) % ajustes.compasesPorFrase;
    const frase = Math.floor(compas / ajustes.compasesPorFrase);
    if (frase !== estado.frase || estado.toma === 'skankSolo') {
      // skankSolo dura un compás: es un respiro, no una sección.
      if (frase !== estado.frase) {
        if (fase !== estado.faseDeLaFrase) { estado.faseDeLaFrase = fase; estado.frasesEnLaFase = 0; } else estado.frasesEnLaFase += 1;
        estado.frase = frase; estado.tomaAnterior = estado.toma;
        estado.toma = (perfil.forma && tomaDeLaForma(fase)) || estado.proxima || sortearToma(fase); estado.proxima = null;
        estado.fundidoDeVuelta = Math.random() < 0.3;
        if (estado.toma !== estado.tomaAnterior) apuntarLoUltimo(estado.toma === 'todo' ? 'vuelve' : 'toma', cuando);
      } else { estado.toma = perfil.pesos ? 'riddim' : 'todo'; }
      estado.gestos = [];
      if (enLaFrase === 0 && Math.random() < perfil.skankAlMuelle) skankAlMuelle(bus, canales, cuando, duracion);
      if (enLaFrase === 0 && /^(groove|peak|break)$/.test(fase) && Math.random() < perfil.tono) girarElTonoDelEco(bus, cuando, duracion);
    }
    // La sirena, en el segundo compás de algunas frases (antes la condición vivía donde nunca se cumplía: 0 sirenas).
    if (enLaFrase === 1 && /^(groove|build|peak)$/.test(fase) && Math.random() < perfil.sirena) { sirena(contexto, bus, cuando, duracion); apuntarLoUltimo('sirena', cuando); }
    aplicarToma(canales, tomaDeLaMesa(), cuando, true, duracion);
    gestosDeEnMedio(contexto, bus, canales, cuando, duracion, enLaFrase, fase);
    if (enLaFrase === ajustes.compasesPorFrase - 1) {
      estado.proxima = sortearToma(fase);
      gestosDelCierre(contexto, bus, canales, cuando, duracion, estado.proxima);
      if (Math.random() < perfil.bajoAlUno) elBajoVuelveEnElUno(canales, estado.proxima, cuando, duracion);
      // La cinta se frena casi siempre con la espiral (el eco que crece y se hunde) y alguna vez sola.
      if (Math.random() < (estado.gestos.includes('espiral') ? perfil.cintaConEspiral : perfil.cintaSola)) { frenarLaCinta(bus, cuando, duracion); apuntarLoUltimo('cinta', cuando); }
    }
  }

  /** Los compases de en medio de la frase: muelle, un golpe al eco y, en el penúltimo, la caja al revés. */
  function gestosDeEnMedio(contexto, bus, canales, cuando, duracion, enLaFrase, fase) {
    if (enLaFrase === 1 || enLaFrase === 2) {
      if (Math.random() < perfil.muelle) golpeDeMuelle(bus, canales, cuando, duracion);
      else if (Math.random() < perfil.golpeAlEco) golpeAlEco(bus, canales, cuando, duracion);
    }
    if (enLaFrase === ajustes.compasesPorFrase - 2 && /^(groove|build|peak|break)$/.test(fase) && Math.random() < perfil.reves) {
      cajaAlReves(contexto, bus, canales, cuando, duracion);
    }
  }

  // ── LA MESA DESDE EL MÓVIL (12-24) ───────────────────────────────────────────────────────────────────────────────
  const GESTOS_DEL_MANDO = ['caja', 'melodia', 'muelle', 'reves', 'cinta', 'bajo', 'sirena'];
  const CADUCA_LO_PEDIDO_S = 4;          // lo pedido con la música parada no sale todo junto al darle al play
  const COMPASES_DE_MEMORIA = 2;
  const mesa = { nivel: 0, base: false, basePedida: false, cola: [], dejarDeEscuchar: null };
  let fuerzaDeLaCaja = 0;                // la del golpe más fuerte de hace poco: cada género toca a la suya
  const golpesDeCaja = new Map();        // paso → { compás contado aquí, fuerza } de la última caja o palmada
  let pasoDeAhora = { numero: 0, cuando: 0, duracion: 0.125, compas: 0 };

  function sePuedeDesdeElMando() {
    return !(typeof window.OfflineAudioContext === 'function' && window.audioCtx instanceof window.OfflineAudioContext)
      && !(typeof window.radioActiva === 'function' && window.radioActiva());
  }
  const hayTrabajoDelMando = () => mesa.cola.length > 0 || mesa.base || mesa.basePedida || mesa.nivel > 0;
  const tomaDeLaMesa = () => (mesa.base ? 'riddim' : estado.toma);

  /** Los pasos donde ha caído la caja en los últimos compases (vacío: no está sonando). Los fantasmas y las palmadas de
   *  adorno no cuentan: lo que se lanza al eco es el golpe que se oye. */
  function pasosDeLaCaja() {
    return [...golpesDeCaja].filter(([, golpe]) => pasoDeAhora.compas - golpe.compas <= COMPASES_DE_MEMORIA && golpe.fuerza >= fuerzaDeLaCaja * 0.8).map(([numero]) => numero).sort((uno, otro) => uno - otro);
  }

  /** Escucha los golpes desde que un móvil abre la mesa: si empezara al pedir el golpe, el primero caería a ciegas. */
  function escucharLaCaja() {
    if (mesa.dejarDeEscuchar) return;
    mesa.dejarDeEscuchar = window.NotasCompartidas?.escuchar?.({
      golpe: (pista, cuando, fuerza) => {
        if (!/^(snare|clap)$/.test(pista)) return false;
        fuerzaDeLaCaja = Math.max(Number(fuerza) || 0, fuerzaDeLaCaja * 0.97);
        const pasos = pasosDelCompas();
        const numero = pasoDeAhora.numero + Math.round((Number(cuando) - pasoDeAhora.cuando) / pasoDeAhora.duracion);
        if (Number.isFinite(numero)) golpesDeCaja.set(((numero % pasos) + pasos) % pasos, { compas: pasoDeAhora.compas, fuerza: Number(fuerza) || 0 });
        return false;   // solo mira: la nota suena aquí
      },
    }) || null;
  }

  /** Lo que ha pedido el móvil, cada cosa cuando le toca: los golpes en la próxima caja, lo demás en el próximo tiempo. */
  function tocarLoPedido(contexto, bus, canales, numeroDePaso, cuando, duracion) {
    if (numeroDePaso === 0) mesa.base = mesa.basePedida && !hayMezcla();   // la banda se va y vuelve en el uno
    const enElTiempo = numeroDePaso % 4 === 0;
    const cajas = pasosDeLaCaja();
    const deGrupos = (patron) => canales.filter((canal) => patron.test(grupoDePista(canal.pista) || '') && !callados.has(canal.corte));
    const lanzar = (patron, entrada, clave, pasosAbierto) => { for (const canal of deGrupos(patron)) lanzarAlEco(canal, entrada, clave, cuando, duracion, pasosAbierto); };
    mesa.cola = mesa.cola.filter((pedido) => {
      if (cuando - pedido.desde > CADUCA_LO_PEDIDO_S || cuando < pedido.desde) return false;
      const conCaja = /^(caja|muelle|reves)$/.test(pedido.gesto);
      if (conCaja && cajas.length ? !cajas.includes(numeroDePaso) : !enElTiempo) return true;   // todavía no
      // Sin caja sonando (un break), el golpe es de los platos: que el botón no se quede mudo.
      const golpe = cajas.length ? /^caja$/ : /^(charles|caja)$/;
      const abierto = cajas.length ? 1 : 2;
      if (pedido.gesto === 'caja') lanzar(golpe, bus.entradaDelEco, 'eco', abierto);
      else if (pedido.gesto === 'muelle') lanzar(golpe, bus.entradaDelMuelle, 'muelle', abierto);
      else if (pedido.gesto === 'reves') { if (revesDelBus(bus, contexto, duracion * pasosDelCompas())) lanzar(golpe, bus.entradaDelReves, 'reves', abierto); }
      else if (pedido.gesto === 'melodia') lanzar(/^(melodia|skank)$/, bus.entradaDelEco, 'eco', 8);
      else if (pedido.gesto === 'cinta') {
        // Frenar un eco vacío no se oye: antes le entra medio compás de banda.
        lanzar(/^(melodia|skank|teclas|caja)$/, bus.entradaDelEco, 'eco', 6);
        frenarLaCinta(bus, cuando, duracion);
      } else if (pedido.gesto === 'sirena') sirena(contexto, bus, cuando, duracion);
      else if (pedido.gesto === 'bajo' && !hayMezcla()) quitarElBajoHastaElUno(deGrupos(/^bajo$/), numeroDePaso, cuando, duracion);
      estado.ultimoDelMando = { gesto: pedido.gesto, paso: numeroDePaso, cuando };
      if (pedido.gesto !== 'bajo' || !hayMezcla()) apuntarLoUltimo(pedido.gesto, cuando, true);
      return false;
    });
  }

  /** El bajo se va ya y cae en el uno: en el siguiente si queda al menos medio compás de hueco; si no, en el otro. */
  function quitarElBajoHastaElUno(canalesDelBajo, numeroDePaso, cuando, duracion) {
    const pasos = pasosDelCompas();
    const quedan = pasos - numeroDePaso;
    const vuelve = cuando + (quedan >= pasos / 2 ? quedan : quedan + pasos) * duracion;
    for (const canal of canalesDelBajo) {
      try {
        canal.corte.cancelScheduledValues(cuando);
        canal.corte.setTargetAtTime(0, cuando, 0.004);
        canal.corte.setTargetAtTime(1, vuelve, 0.004);
      } catch (error) { window.RedDeFallos?.avisar(error, 'el bajo que quita el móvil'); }
    }
  }

  const mando = {
    GESTOS: GESTOS_DEL_MANDO,
    escuchar: escucharLaCaja,
    ponerNivel(nivel) { mesa.nivel = Math.max(0, Math.min(NIVELES_DEL_MANDO.length - 1, Math.round(Number(nivel)) || 0)); },
    ponerBase(sola) { mesa.basePedida = sola === true; },
    pedir(gesto) {
      if (!GESTOS_DEL_MANDO.includes(gesto) || !sePuedeDesdeElMando()) return false;
      if (!mesa.cola.some((pedido) => pedido.gesto === gesto)) mesa.cola.push({ gesto, desde: Number(window.audioCtx?.currentTime) || 0 });   // dos toques seguidos son uno
      return true;
    },
    soltarTodo() { mesa.nivel = 0; mesa.basePedida = false; mesa.base = false; mesa.cola = []; },
    estado: () => ({ nivel: mesa.nivel, base: mesa.basePedida, delGenero: perfilDelGenero() !== null, mezcla: hayMezcla(), sePuede: sePuedeDesdeElMando() }),
    pasosDeLaCaja,
    /** Lo último que ha salido por la mesa ({ gesto, cuando, pedido, numero }) o null: el chivato del mando. */
    ultimo: () => estado.ultimoHecho || null,
  };

  // `busDe` solo para medir (sondas): el bus del técnico en un contexto, sin crearlo.
  window.TecnicoDeDub = { paso, activo, estado, ajustes, TOMAS, busDe: (contexto) => busPorContexto.get(contexto) || null, montarBus: busDelTecnico, sirena, frenarLaCinta, mando };
})();
