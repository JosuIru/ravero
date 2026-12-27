/**
 * MANDO MÓVIL — TU VOZ COMO PAD (2026-09-29)
 * ============================================
 * El móvil graba hasta 6 s con su micro («¡eeeh!», un nombre, una frase) y los manda en trozos de base64
 * (16 kHz, 16 bits, ya recortados y normalizados en el móvil). Aquí se juntan, se hace un
 * AudioBuffer y queda como:
 *   · el pad «voz» (mando-instrumento.js lo dispara por su lista blanca, a tempo y en redoble);
 *   · una fuente del plato (mando-plato.js la pone en su disco para rascarla).
 * Al tenerla entera se contesta `voz-lista` al móvil. Solo se guarda en memoria.
 *
 * VARIAS PISTAS (29-09 noche): HUECOS voces a la vez. El móvil dice en qué `hueco` (0..3) va cada
 * grabación; la nueva sustituye solo a la de su hueco. Los pads son «voz» (hueco 0, el de siempre),
 * «voz2», «voz3» y «voz4»; el plato rasca el hueco que le pida el móvil.
 *
 * ENCAJADA EN LA CANCIÓN (01-10): el pad ya no suena seco. Lleva el CARÁCTER del género que suena
 * (eco a tempo, sala, filtro y suciedad: ver CARACTERES) y el móvil puede pedir un `modo`:
 * «tartamudeo» (el arranque repetido a semicorcheas y luego la voz), «reves», «grave» o «aguda»
 * (como un vinilo más lento o más rápido). Y una voz SOSTENIDA («eeeh», una nota cantada) se
 * AFINA sola a la tonalidad que suena; una frase hablada no tiene un tono y se deja como está.
 * El plato sigue rascando la voz seca y sin afinar.
 * Dos modos más salen de mando-voz-formas.js: «compas» (la voz se estira o se encoge, sin cambiar
 * de tono, hasta ocupar justo 1, 2, 4… tiempos) y «robot» (un vocoder: el acorde que suena en
 * ese momento, hablado por la voz).
 * Y RAVERO LA LANZA SOLA (`sola: true` del móvil): mientras suena la canción, las voces grabadas
 * entran por turnos donde encajan (ver LA SOLA).
 *
 * Todo lo que llega se desconfía: id corto, partes acotadas, base64 de verdad y duración tope.
 *
 * Condición que manda (§0 del plan, relajado el 28-09): hasta que el mando se enciende este
 * archivo no hace NADA; encendido, sin voz no hay ni buffer ni nodos.
 */
(function () {
  'use strict';

  const FRECUENCIA = 16000;
  const SEGUNDOS_MAXIMOS = 6.2;   // 6 s desde la noche del 29-09 (antes 2)
  const PARTES_MAXIMAS = 32;       // ~43 000 caracteres por segundo, en trozos de 12 000
  const CARACTERES_MAXIMOS_POR_PARTE = 16000;
  // LA VOZ POR ENCIMA DE LA MEZCLA (29-09, «graba pero no se oye apenas»; medido: +0 dB en la banda
  // de la voz en techno, hardtechno y reggae). Por el bus de música la aplastaban sus preganancias y
  // su limitador, y normalizada solo por el pico tenía poca chicha media. Ahora va por SU cadena: un
  // compresor que le da cuerpo y una ganancia, directa a masterBus, como un sample de DJ encima de
  // todo; el limitador del máster sigue guardando el pico.
  // Y mientras suena, la MÚSICA SE APARTA (~−6 dB), como hace un DJ para que un sample de voz se
  // entienda: en hardtechno la mezcla ya va contra el limitador y subir la voz solo lo hacía bajar
  // todo. Un ConstantSource del mando suma −(base × PROFUNDIDAD) sobre el duck de la música y
  // sobre la preganancia de batería, con ataque rápido y vuelta suave. Nada se recablea.
  const NIVEL = 1;
  const GANANCIA_DE_LA_CADENA = 2.2;
  const PROFUNDIDAD_DEL_APARTE = 0.5;   // la música a la mitad (−6 dB) mientras suena la voz
  const ATAQUE_DEL_APARTE_S = 0.01;
  const VUELTA_DEL_APARTE_S = 0.08;
  const ATAQUE_DEL_FRENADO_S = 0.03;    // tape stop y backspin: la canción se va mientras entra la cola que cae
  const VUELTA_DEL_FRENADO_S = 0.02;
  const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
  const CORTE_DE_LA_ANTERIOR_S = 0.006;
  const HUECOS = 4; // la voz que sonaba se apaga así al volver a tocar el pad
  const GRABACIONES_A_MEDIAS = 4;

  // EL CARÁCTER POR GÉNERO (01-10, «adaptarlos un poco a donde encajan»): la voz seca suena pegada
  // encima; con el eco a tempo y la sala del género, suena puesta adrede. Delante del compresor
  // va un tramo solo de los pads: paso alto y paso bajo, una rama sucia (tanh) que se mezcla con
  // la limpia, un eco a tempo con su vuelta y una sala. El eco y la sala salen DESPUÉS del
  // compresor (sus colas no se bombean). Los nodos se montan una vez; cada golpe solo lleva los
  // parámetros al carácter del género que suena.
  // ecoPasos: 16avos entre repeticiones (0 = sin eco). eco, vuelta, sala y suciedad: de 0 a 1.
  // graves y agudos: los cortes del paso alto y del paso bajo, en Hz.
  const CARACTERES = {
    dub: { ecoPasos: 3, eco: 0.45, vuelta: 0.55, sala: 0.2, graves: 160, agudos: 6000, suciedad: 0 },
    club: { ecoPasos: 4, eco: 0.22, vuelta: 0.3, sala: 0.1, graves: 280, agudos: 4200, suciedad: 0.35 },
    duro: { ecoPasos: 2, eco: 0.15, vuelta: 0.2, sala: 0, graves: 400, agudos: 3200, suciedad: 0.8 },
    urbano: { ecoPasos: 4, eco: 0.18, vuelta: 0.25, sala: 0.12, graves: 120, agudos: 7000, suciedad: 0.15 },
    banda: { ecoPasos: 0, eco: 0, vuelta: 0, sala: 0.2, graves: 100, agudos: 7000, suciedad: 0 },
    aire: { ecoPasos: 6, eco: 0.3, vuelta: 0.5, sala: 0.45, graves: 140, agudos: 6000, suciedad: 0 },
  };
  const GENEROS_DUB = ['reggae', 'ska', 'raggamuffin', 'asiandub', 'dubstep', 'jungle'];
  const GENEROS_DUROS = ['hardtechno', 'industrial', 'gabber', 'hardcore', 'dark', 'punk', 'metal'];
  const CARACTER_DE_LA_FAMILIA = { electronic: 'club', urban: 'urbano', band: 'banda', world: 'aire' };
  const ECO_SEGURO = { ecoPasos: 3, eco: 0.42, vuelta: 0.5, sala: 0.25, graves: 90, agudos: 7600 };
  const CARACTER_SIN_GENERO = 'banda'; // el más discreto: solo un poco de sala
  const RETARDO_MAXIMO_S = 1.5;
  const CORTE_DEL_ECO_HZ = 3000;       // cada repetición vuelve más apagada, como un eco de cinta
  const SUELO_DEL_ECO_HZ = 220;        // y con menos graves: las repeticiones no embarran el bajo
  const RETORNO_DEL_ECO = 0.55;
  const RETORNO_DEL_ECO_DE_LAS_PISTAS = 1.3; // medido: sin esto su eco quedaba a −23 dB de la pista; así, a unos −16
  const ANCHO_DEL_ECO = 0.65;          // cuánto se abre a cada lado (1 = del todo)
  const LLORO_DE_LA_CINTA_HZ = 0.45;   // el vaivén de la cinta
  const LLORO_DE_LA_CINTA_S = 0.0012;  // …de poco más de una milésima: se nota como vida, no como desafinado
  const PRIMERAS_REFLEXIONES = 6;      // por lado, en los primeros 60 ms de la sala
  const SEGUNDOS_DE_SALA = 1.6;
  const PRERRETARDO_DE_SALA_S = 0.02;
  const EMPUJE_DE_LA_SUCIEDAD = 3;     // cuánto se aprieta la voz contra el tanh de la rama sucia
  const CAMBIO_DE_CARACTER_S = 0.03;
  // LOS MODOS (01-10): cómo suena el pad. El tartamudeo son GOLPES_DEL_TARTAMUDEO arranques de una
  // semicorchea («e-e-e-») y, en la cuarta, la voz entera («eeeh»).
  const MODOS = ['entera', 'tartamudeo', 'reves', 'grave', 'aguda', 'compas', 'robot'];
  const SEMITONOS_DEL_MODO = { grave: -7, aguda: 7 }; // una quinta: se nota y la voz aún se entiende
  const GOLPES_DEL_TARTAMUDEO = 3;
  const LLENO_DEL_TROZO = 0.8;         // parte de la semicorchea que suena antes de apagarse
  // A COMPÁS: la voz se lleva a la potencia de dos de tiempos más cercana a lo que dura (1, 2, 4…).
  // Fuera de estos límites el estirado ya se oye raro, y se deja como está.
  const TIEMPOS_MAXIMOS = 16;
  const ESTIRADO_MINIMO = 0.6;
  const ESTIRADO_MAXIMO = 1.7;
  const ESTIRADO_QUE_NO_SE_NOTA = 0.03;
  const OCTAVA_DEL_ROBOT = 48;         // Do2: las sierras del robot cantan en esta octava
  // LA SOLA (01-10, «lanzarlos en las canciones»): con `sola` puesta, Ravero lanza las voces por
  // turnos en dos sitios, siempre a tempo y con el carácter del género:
  //   · al EMPEZAR UNA SECCIÓN (cambia su nombre): la voz entera en el 1;
  //   · al ACABAR CADA FRASE de COMPASES_DE_LA_FRASE compases: el tartamudeo en las tres últimas
  //     semicorcheas, y la voz cae en el 1 de la frase nueva.
  // Nunca dos seguidas (COMPASES_ENTRE_LANZAMIENTOS) ni encima de un pad tocado a mano hace poco.
  const COMPASES_DE_LA_FRASE = 8;
  const COMPASES_ENTRE_LANZAMIENTOS = 2;
  const DESCANSO_TRAS_UN_PAD_S = 4;

  // AFINADA A LA CANCIÓN (01-10): al llegar la voz se mide su tono (autocorrelación por tramos). Si
  // tiene uno ESTABLE, cada golpe la lleva —cambiando su velocidad, como un vinilo— a la nota de
  // reposo más cercana de la tonalidad viva (tónica, tercera o quinta). Como mucho AFINADO_MAXIMO
  // semitonos: más lejos se deja como está, que una voz muy movida de sitio ya no es la tuya.
  const TONO_MINIMO_HZ = 80;
  const TONO_MAXIMO_HZ = 500;
  const TRAMO_DEL_TONO_S = 0.04;
  const NIVEL_MINIMO_DEL_TRAMO = 0.02;  // RMS: por debajo es un silencio entre sílabas
  const PARECIDO_MINIMO = 0.6;          // de la onda con ella misma un periodo después (1 = idéntica)
  const TRAMOS_MINIMOS_CON_TONO = 4;    // se mira un tramo de cada dos: unos 0,3 s cantados
  const PARTE_ESTABLE = 0.7;            // de los tramos con tono, los que están a ±1 semitono de la mediana
  const AFINADO_MAXIMO = 3;

  /** El tono de una voz sostenida, en nota MIDI con decimales; null si no tiene uno estable. */
  function tonoDeLaVoz(canal) {
    const largo = Math.round(TRAMO_DEL_TONO_S * FRECUENCIA);
    const retrasoMinimo = Math.floor(FRECUENCIA / TONO_MAXIMO_HZ);
    const retrasoMaximo = Math.ceil(FRECUENCIA / TONO_MINIMO_HZ);
    const parecidos = new Float32Array(retrasoMaximo + 1);
    const tonos = [];
    for (let inicio = 0; inicio + largo + retrasoMaximo <= canal.length; inicio += largo * 2) {
      let energia = 0;
      for (let i = inicio; i < inicio + largo; i += 1) energia += canal[i] * canal[i];
      if (Math.sqrt(energia / largo) < NIVEL_MINIMO_DEL_TRAMO) continue;
      let mejorParecido = 0;
      for (let retraso = retrasoMinimo; retraso <= retrasoMaximo; retraso += 1) {
        let suma = 0;
        for (let i = inicio; i < inicio + largo; i += 1) suma += canal[i] * canal[i + retraso];
        parecidos[retraso] = suma / energia;
        if (parecidos[retraso] > mejorParecido) mejorParecido = parecidos[retraso];
      }
      if (mejorParecido < PARECIDO_MINIMO) continue;
      // El primer pico casi tan alto como el mejor: el periodo de verdad, no su doble ni su triple.
      let periodo = retrasoMinimo;
      while (parecidos[periodo] < mejorParecido * 0.9) periodo += 1;
      while (periodo < retrasoMaximo && parecidos[periodo + 1] > parecidos[periodo]) periodo += 1;
      tonos.push(69 + 12 * Math.log2(FRECUENCIA / periodo / 440));
    }
    if (tonos.length < TRAMOS_MINIMOS_CON_TONO) return null;
    const mediana = tonos.slice().sort((a, b) => a - b)[Math.floor(tonos.length / 2)];
    const estables = tonos.filter((tono) => Math.abs(tono - mediana) <= 1);
    if (estables.length < tonos.length * PARTE_ESTABLE) return null;
    return estables.reduce((suma, tono) => suma + tono, 0) / estables.length;
  }

  /** La escala que suena: sus grados (semitonos sobre la tónica) y la tónica; null si no se sabe. */
  function escalaViva() {
    const escala = typeof window.getLiveScaleDegrees === 'function' ? window.getLiveScaleDegrees() : null;
    const grados = escala && Array.isArray(escala.semis) && escala.semis.length >= 5 ? escala.semis : null;
    if (!grados) return null;
    const estado = typeof state !== 'undefined' && state ? state : {};
    return { grados: grados, tonica: (Number(estado.autoComposerPhraseRoot) || 0) + (Number(estado.autoComposerKeyShift) || 0) };
  }

  /** Las notas de reposo de la tonalidad viva (tónica, tercera y quinta), de 0 a 11; null sin escala. */
  function notasDeReposo() {
    const viva = escalaViva();
    if (!viva) return null;
    const { grados, tonica } = viva;
    const tercera = grados.includes(4) ? 4 : (grados.includes(3) ? 3 : null);
    return [0, tercera, grados.includes(7) ? 7 : null].filter((grado) => grado !== null).map((grado) => (((tonica + grado) % 12) + 12) % 12);
  }

  /** Cuántos semitonos se mueve la voz en este golpe: los del modo y, si tiene tono, el afinado. */
  function semitonosDelGolpe(voz, modo) {
    const delModo = SEMITONOS_DEL_MODO[modo] || 0;
    const reposos = voz.tono === null ? null : notasDeReposo();
    if (!reposos) return delModo;
    let afinado = null;
    for (const reposo of reposos) {
      const desvio = ((((reposo - voz.tono - delModo) % 12) + 18) % 12) - 6; // de −6 a +6: por el lado corto
      if (afinado === null || Math.abs(desvio) < Math.abs(afinado)) afinado = desvio;
    }
    return Math.abs(afinado) <= AFINADO_MAXIMO ? delModo + afinado : delModo;
  }

  const pendientes = new Map(); // id → { partes, hueco, trozos: [], llegadas }
  const voces = new Array(HUECOS).fill(null); // por hueco: { buffer, segundos, tono }

  /** El hueco de un pad («voz» → 0, «voz3» → 2) o de un número que llega; null si no vale. */
  function huecoDe(valor) {
    const numero = typeof valor === 'string' ? (valor === 'voz' ? 0 : Number(valor.slice(3)) - 1) : Number(valor);
    return Number.isInteger(numero) && numero >= 0 && numero < HUECOS ? numero : null;
  }

  function contestar(id, ok, segundos, hueco) {
    const puente = window.MandoMovil;
    if (puente && typeof puente.enviar === 'function') {
      puente.enviar({ v: 1, tipo: 'voz-lista', id: id, hueco: hueco, ok: ok, segundos: ok ? Math.round(segundos * 100) / 100 : null });
    }
  }

  function construir(id, trozos, hueco) {
    const ctx = window.audioCtx;
    try {
      const binario = atob(trozos.join(''));
      const muestras = Math.min(Math.floor(binario.length / 2), Math.round(SEGUNDOS_MAXIMOS * FRECUENCIA));
      if (!ctx || muestras < FRECUENCIA * 0.05) {
        contestar(id, false, 0, hueco);
        return;
      }
      const buffer = ctx.createBuffer(1, muestras, FRECUENCIA);
      const canal = buffer.getChannelData(0);
      for (let i = 0; i < muestras; i += 1) {
        const bajo = binario.charCodeAt(2 * i);
        const alto = binario.charCodeAt(2 * i + 1);
        let valor = (alto << 8) | bajo;
        if (valor >= 0x8000) valor -= 0x10000;
        canal[i] = valor / 32767;
      }
      voces[hueco] = { buffer: buffer, segundos: muestras / FRECUENCIA, tono: tonoDeLaVoz(canal) };
      contestar(id, true, voces[hueco].segundos, hueco);
      const plato = window.MandoMovil && window.MandoMovil.plato;
      if (plato && typeof plato.alNuevaVoz === 'function') plato.alNuevaVoz(hueco);
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'montar la voz del mando');
      contestar(id, false, 0, hueco);
    }
  }

  function recibir(dato) {
    if (typeof dato.sola === 'boolean') {
      ponerSola(dato.sola);
      return;
    }
    const id = typeof dato.id === 'string' && dato.id.length <= 40 ? dato.id : null;
    const partes = Number(dato.partes);
    const parte = Number(dato.parte);
    const datos = typeof dato.datos === 'string' ? dato.datos : null;
    const hueco = dato.hueco === undefined ? 0 : huecoDe(dato.hueco); // un móvil antiguo no lo manda
    if (hueco === null) return;
    if (!id || !Number.isInteger(partes) || partes < 1 || partes > PARTES_MAXIMAS) return;
    if (!Number.isInteger(parte) || parte < 0 || parte >= partes) return;
    if (!datos || datos.length > CARACTERES_MAXIMOS_POR_PARTE || !BASE64.test(datos)) return;
    let grabacion = pendientes.get(id);
    if (!grabacion) {
      // Varios móviles pueden mandar a la vez (revisión del 01-10: con «una sola a medias» se
      // borraban entre sí a cada trozo). Como mucho GRABACIONES_A_MEDIAS; la más vieja se cae.
      while (pendientes.size >= GRABACIONES_A_MEDIAS) pendientes.delete(pendientes.keys().next().value);
      grabacion = { partes: partes, hueco: hueco, trozos: new Array(partes), llegadas: 0 };
      pendientes.set(id, grabacion);
    }
    if (grabacion.partes !== partes || grabacion.trozos[parte] !== undefined) return;
    grabacion.trozos[parte] = datos;
    grabacion.llegadas += 1;
    if (grabacion.llegadas === partes) {
      pendientes.delete(id);
      construir(id, grabacion.trozos, grabacion.hueco);
    }
  }

  let cadena = null; // { ctx, entrada, apartes: [parámetros que se apartan] }
  /** La cadena de la voz en este contexto: compresor → ganancia → masterBus (una sola, compartida). */
  function salidaDeLaVoz(ctx) {
    if (cadena && cadena.ctx === ctx) return cadena.entrada;
    const destinoFinal = window.masterBus || null;
    if (!destinoFinal || typeof ctx.createDynamicsCompressor !== 'function') return destinoFinal;
    const compresor = ctx.createDynamicsCompressor();
    compresor.threshold.value = -26;
    compresor.knee.value = 8;
    compresor.ratio.value = 5;
    compresor.attack.value = 0.003;
    compresor.release.value = 0.15;
    const ganancia = ctx.createGain();
    ganancia.gain.value = GANANCIA_DE_LA_CADENA;
    compresor.connect(ganancia);
    // SU PROPIO TECHO (02-10, auditoría): voces, eco y sala sumados tras el ×2,2 llegaban al máster
    // a −1,5 dBFS o más y su limitador «respiraba» con toda la canción. Este limita solo lo del
    // mando; el ×0,88 quita el realce automático (~+1 dB) que Chrome pone en todo compresor.
    const techo = ctx.createDynamicsCompressor();
    techo.threshold.value = -2;
    techo.knee.value = 1;
    techo.ratio.value = 20;
    techo.attack.value = 0.002;
    techo.release.value = 0.1;
    const compensacion = ctx.createGain();
    compensacion.gain.value = 0.88;
    ganancia.connect(techo);
    techo.connect(compensacion);
    compensacion.connect(destinoFinal);
    const apartes = [];
    const params = [window.musicDuckGainNode && window.musicDuckGainNode.gain, typeof drumsBusPreGainNode !== 'undefined' && drumsBusPreGainNode && drumsBusPreGainNode.gain];
    // Quién resta y cuánto lo lleva el puente (aparte): aquí solo qué parámetros se apartan.
    for (const param of params) if (param && window.MandoMovil.aparte.preparar(ctx, param)) apartes.push(param);
    cadena = { ctx: ctx, entrada: compresor, ganancia: ganancia, apartes: apartes };
    return compresor;
  }

  /** La música se aparta de `desde` a `hasta` (reloj de audio) para que la voz se entienda. */
  function apartarLaMusica(desde, hasta, quien) {
    if (!cadena) return;
    for (const param of cadena.apartes) {
      window.MandoMovil.aparte.pedir(cadena.ctx, param, quien || 'voz', PROFUNDIDAD_DEL_APARTE, desde, ATAQUE_DEL_APARTE_S, hasta, VUELTA_DEL_APARTE_S);
    }
  }

  /** El carácter que le toca al género que suena ahora (una clave de CARACTERES). */
  function caracterDelGenero() {
    const genero = String((typeof state !== 'undefined' && state && state.autoComposerGenre) || '').toLowerCase();
    if (!genero) return CARACTER_SIN_GENERO;
    if (GENEROS_DUB.indexOf(genero) >= 0) return 'dub';
    if (GENEROS_DUROS.indexOf(genero) >= 0) return 'duro';
    const familia = typeof window.getGenreFamily === 'function' ? window.getGenreFamily(genero) : null;
    return CARACTER_DE_LA_FAMILIA[familia] || CARACTER_SIN_GENERO;
  }

  function duracionDelPaso() {
    const paso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : 0;
    return Number.isFinite(paso) && paso > 0 ? paso : 0.125;
  }

  /** La sala: ruido que se apaga, tras un respiro (el convolver lo normaliza él). */
  // ESTÉREO Y QUE SE APAGA OSCURECIÉNDOSE (01-10, «mejora esos efectos»): la de antes era un canal
  // de ruido blanco con caída —una sala plana, en el centro y con la cola igual de brillante que
  // el principio—. Ahora cada lado tiene su ruido (la sala rodea), unas primeras reflexiones
  // sueltas antes de la cola, y un paso bajo que se va cerrando: en una sala de verdad los
  // agudos mueren antes.
  function impulsoDeLaSala(ctx) {
    const largo = Math.round(SEGUNDOS_DE_SALA * ctx.sampleRate);
    const impulso = ctx.createBuffer(2, largo, ctx.sampleRate);
    const primera = Math.round(PRERRETARDO_DE_SALA_S * ctx.sampleRate);
    for (let lado = 0; lado < 2; lado += 1) {
      const canal = impulso.getChannelData(lado);
      let apagado = 0;
      for (let i = primera; i < largo; i += 1) {
        const avance = (i - primera) / (largo - primera);
        const brillo = 0.75 * Math.pow(1 - avance, 2) + 0.05; // el paso bajo de un polo se cierra con la cola
        apagado += brillo * ((Math.random() * 2 - 1) - apagado);
        canal[i] = apagado * Math.exp(-6 * avance);
      }
      for (let reflexion = 0; reflexion < PRIMERAS_REFLEXIONES; reflexion += 1) {
        const sitio = primera + Math.floor((0.004 + Math.random() * 0.06) * ctx.sampleRate);
        if (sitio < largo) canal[sitio] += (Math.random() < 0.5 ? -1 : 1) * (0.7 - reflexion * 0.08);
      }
    }
    return impulso;
  }

  /** La cinta del eco: casi recta para lo flojo (tanh(x) ≈ x) y redondea lo fuerte; nunca da más de lo que entra. */
  function curvaDeLaCinta() {
    const curva = new Float32Array(1025);
    for (let i = 0; i < curva.length; i += 1) curva[i] = Math.tanh(1.5 * (i / 512 - 1)) / 1.5;
    return curva;
  }

  function curvaDeLaSuciedad() {
    const curva = new Float32Array(1025);
    const techo = Math.tanh(EMPUJE_DE_LA_SUCIEDAD);
    for (let i = 0; i < curva.length; i += 1) curva[i] = Math.tanh(EMPUJE_DE_LA_SUCIEDAD * (i / 512 - 1)) / techo;
    return curva;
  }

  // DOS TRAMOS (revisión del 01-10): uno para los pads, con el carácter del género, y otro para las
  // grabaciones con efectos, con su eco seguro. Cuando compartían uno, cualquier pad le cambiaba
  // el carácter a la grabación que seguía sonando (y en géneros duros la metía por el megáfono).
  // El de las grabaciones solo se monta si alguna pide efectos.
  // Cada uno: { ctx, entrada, …nodos, caracter, segundosDelEco } — o solo { ctx, entrada } si va seco.
  const tramos = { pads: null, pistas: null };
  /** El tramo `cual` delante del compresor; si el navegador no puede montarlo, va seco. */
  function tramoDeLosPads(ctx, compresor, cual) {
    const guardado = tramos[cual || 'pads'];
    if (guardado && guardado.ctx === ctx) return guardado;
    let tramo = null;
    try {
      const pasoAlto = ctx.createBiquadFilter();
      pasoAlto.type = 'highpass';
      const pasoBajo = ctx.createBiquadFilter();
      pasoBajo.type = 'lowpass';
      const limpia = ctx.createGain();
      const saturador = ctx.createWaveShaper();
      saturador.curve = curvaDeLaSuciedad();
      const sucia = ctx.createGain();
      const tratada = ctx.createGain();
      pasoAlto.connect(pasoBajo);
      pasoBajo.connect(limpia);
      pasoBajo.connect(saturador);
      saturador.connect(sucia);
      limpia.connect(tratada);
      sucia.connect(tratada);
      tratada.connect(compresor);
      // EL ECO DE CINTA, DE LADO A LADO (01-10, «mejora esos efectos»). Era un retardo mono con un
      // paso bajo: repeticiones idénticas, en el centro, cada una solo algo más apagada. Ahora son
      // dos retardos que se pasan la voz (izquierda → derecha → izquierda…), y en cada salto la
      // repetición pierde graves y agudos y se aprieta un poco contra un tanh, como en una cinta
      // que se va gastando. Un vaivén lento mueve el tiempo del retardo unas milésimas: el lloro
      // de la cinta, que es lo que hace que un eco de dub no suene a copia digital.
      const envioAlEco = ctx.createGain();
      const vuelta = ctx.createGain(); // la misma para los dos saltos: es la «realimentación» del carácter
      const lloro = ctx.createOscillator();
      lloro.frequency.value = LLORO_DE_LA_CINTA_HZ;
      const hondoDelLloro = ctx.createGain();
      hondoDelLloro.gain.value = LLORO_DE_LA_CINTA_S;
      lloro.connect(hondoDelLloro);
      // El eco vuelve DESPUÉS del compresor, que a la voz seca sí la aprieta: sin este retorno la
      // primera repetición salía casi tan fuerte como la voz (medido: 0,42 frente a 0,49).
      const retornoDelEco = ctx.createGain();
      // Las grabaciones entran más bajas que una voz de pad (su regulador nace a media altura) y el
      // compresor les sube lo seco, no el eco: su retorno va más alto para que el eco se siga oyendo.
      retornoDelEco.gain.value = cual === 'pistas' ? RETORNO_DEL_ECO_DE_LAS_PISTAS : RETORNO_DEL_ECO;
      retornoDelEco.connect(cadena.ganancia);
      const lados = [-ANCHO_DEL_ECO, ANCHO_DEL_ECO].map((sitio) => {
        const retardoDelLado = ctx.createDelay(RETARDO_MAXIMO_S);
        hondoDelLloro.connect(retardoDelLado.delayTime);
        const sinAgudos = ctx.createBiquadFilter();
        sinAgudos.type = 'lowpass';
        sinAgudos.frequency.value = CORTE_DEL_ECO_HZ;
        const sinGraves = ctx.createBiquadFilter();
        sinGraves.type = 'highpass';
        sinGraves.frequency.value = SUELO_DEL_ECO_HZ;
        const gastado = ctx.createWaveShaper();
        gastado.curve = curvaDeLaCinta();
        const lado = ctx.createStereoPanner();
        lado.pan.value = sitio;
        retardoDelLado.connect(sinAgudos);
        sinAgudos.connect(sinGraves);
        sinGraves.connect(gastado);
        gastado.connect(lado);
        lado.connect(retornoDelEco);
        return { retardo: retardoDelLado, salida: gastado };
      });
      const retardo = lados[0].retardo;
      const cruce = ctx.createGain(); // lo que sale por la derecha vuelve a la izquierda, con la misma vuelta
      tratada.connect(envioAlEco);
      envioAlEco.connect(retardo);
      lados[0].salida.connect(vuelta);
      vuelta.connect(lados[1].retardo);
      lados[1].salida.connect(cruce);
      cruce.connect(retardo);
      lloro.start();
      const envioALaSala = ctx.createGain();
      const sala = ctx.createConvolver();
      sala.buffer = impulsoDeLaSala(ctx);
      tratada.connect(envioALaSala);
      envioALaSala.connect(sala);
      sala.connect(cadena.ganancia);
      tramo = { ctx: ctx, entrada: pasoAlto, pasoAlto: pasoAlto, pasoBajo: pasoBajo, limpia: limpia, sucia: sucia, envioAlEco: envioAlEco, retardo: retardo, retardoDeVuelta: lados[1].retardo, vuelta: vuelta, cruce: cruce, envioALaSala: envioALaSala, caracter: null, segundosDelEco: 0 };
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'montar el carácter de la voz del mando');
      tramo = { ctx: ctx, entrada: compresor };
    }
    tramos[cual || 'pads'] = tramo;
    return tramo;
  }

  /** Lleva el tramo al carácter del género que suena; el eco, a su figura en el tempo de ahora. */
  function ponerCaracter(cuando, conEcoSeguro) {
    const tramo = tramos[conEcoSeguro ? 'pistas' : 'pads'];
    if (!tramo || !tramo.pasoAlto) return;
    const delGenero = caracterDelGenero();
    // CON ECO SEGURO (01-10, «el eco de las grabaciones creo que no funciona»): quien pide efectos
    // para una grabación quiere OÍRLOS, y medido en rock el carácter del género era solo una sala
    // a −32 dB. Para ellas el eco y la sala no bajan de un mínimo, y sin filtro ni suciedad.
    const nombre = delGenero + (conEcoSeguro ? '+eco' : '');
    const base = CARACTERES[delGenero];
    const caracter = !conEcoSeguro ? base : Object.assign({}, base, {
      ecoPasos: base.ecoPasos || ECO_SEGURO.ecoPasos,
      eco: Math.max(base.eco, ECO_SEGURO.eco),
      vuelta: Math.max(base.vuelta, ECO_SEGURO.vuelta),
      sala: Math.max(base.sala, ECO_SEGURO.sala),
      graves: ECO_SEGURO.graves,
      agudos: ECO_SEGURO.agudos,
      suciedad: 0,
    });
    const segundosDelEco = Math.min(RETARDO_MAXIMO_S, caracter.ecoPasos * duracionDelPaso());
    if (nombre === tramo.caracter && segundosDelEco === tramo.segundosDelEco) return;
    const estrena = tramo.caracter === null; // la primera vez se pone de golpe: no hay de dónde venir
    const llevar = (parametro, valor) => {
      if (estrena) parametro.value = valor;
      else parametro.setTargetAtTime(valor, cuando, CAMBIO_DE_CARACTER_S);
    };
    llevar(tramo.pasoAlto.frequency, caracter.graves);
    llevar(tramo.pasoBajo.frequency, caracter.agudos);
    llevar(tramo.limpia.gain, 1 - caracter.suciedad);
    llevar(tramo.sucia.gain, caracter.suciedad);
    llevar(tramo.envioAlEco.gain, caracter.eco);
    llevar(tramo.vuelta.gain, caracter.vuelta);
    llevar(tramo.cruce.gain, caracter.vuelta);
    llevar(tramo.envioALaSala.gain, caracter.sala);
    if (segundosDelEco > 0) {
      llevar(tramo.retardo.delayTime, segundosDelEco);
      llevar(tramo.retardoDeVuelta.delayTime, segundosDelEco);
    }
    tramo.caracter = nombre;
    tramo.segundosDelEco = segundosDelEco;
  }

  /** La voz del `hueco` del revés (se hace la primera vez que se pide y se guarda con ella). */
  function vozDelReves(ctx, voz) {
    if (!voz.reves) {
      const original = voz.buffer.getChannelData(0);
      const reves = ctx.createBuffer(1, original.length, FRECUENCIA);
      const canal = reves.getChannelData(0);
      for (let i = 0; i < original.length; i += 1) canal[i] = original[original.length - 1 - i];
      voz.reves = reves;
    }
    return voz.reves;
  }

  /** La voz estirada para que, sonando a `tasa`, ocupe justo sus tiempos; null si no hace falta o no se puede. */
  function vozACompas(ctx, voz, tasa) {
    const formas = window.MandoMovil.vozFormas;
    if (!formas) return null;
    const negra = 4 * duracionDelPaso();
    const tiempos = Math.max(1, Math.min(TIEMPOS_MAXIMOS, Math.pow(2, Math.round(Math.log2(voz.segundos / tasa / negra)))));
    const proporcion = Math.round(((tiempos * negra * tasa) / voz.segundos) * 100) / 100;
    if (proporcion < ESTIRADO_MINIMO || proporcion > ESTIRADO_MAXIMO || Math.abs(proporcion - 1) < ESTIRADO_QUE_NO_SE_NOTA) return null;
    // La estirada vale mientras el tempo no se haya movido más de un pelo (un 3 % no se oye como «fuera de compás»).
    if (voz.estirada && Math.abs(voz.estirada.proporcion - proporcion) <= ESTIRADO_QUE_NO_SE_NOTA) return voz.estirada.buffer;
    const guardar = (canal) => {
      const buffer = ctx.createBuffer(1, canal.length, FRECUENCIA);
      buffer.getChannelData(0).set(canal);
      voz.estirada = { proporcion: proporcion, buffer: buffer }; // se guarda: el redoble y el siguiente golpe no la rehacen
      return buffer;
    };
    // La cuenta (decenas de millones de productos en una voz de 6 s) va en un hilo aparte: en el
    // principal podía dar un tirón al audio justo al tocar el pad. Este golpe suena sin estirar
    // y los siguientes, ya a compás. Sin hilos (las sondas), como antes: en el acto.
    if (typeof formas.estirarAparte !== 'function') return guardar(formas.estirar(voz.buffer.getChannelData(0), proporcion, FRECUENCIA));
    // Un solo trabajo a la vez por voz: con el tempo deslizándose, cada golpe pedía otra proporción
    // y los trabajos se amontonaban en el hilo sin que ninguno llegara a valer.
    if (!voz.estirando) {
      voz.estirando = true;
      formas.estirarAparte(voz.buffer.getChannelData(0), proporcion, FRECUENCIA).then(guardar).catch((e) => {
        window.RedDeFallos?.avisar(e, 'estirar la voz del mando');
        formas.estirarAparte = null; // sin hilo (no se pudo crear, o murió dos veces): desde ahora, en el acto
      }).finally(() => {
        voz.estirando = false;
      });
    }
    return voz.estirada ? voz.estirada.buffer : null; // mientras llega la nueva, la de antes (casi a compás) mejor que sin estirar
  }

  /**
   * El acorde que suena AHORA, de 0 a 11 y con la raíz primero: la banda publica su raíz
   * (autoComposerBandChordRoot) y se monta por terceras sobre la escala viva. Si la raíz no está
   * en la escala (o la escala no es de siete notas), raíz y quinta. Null si nadie publica acorde.
   */
  function acordeQueSuena() {
    const estado = typeof state !== 'undefined' && state ? state : {};
    const raiz = estado.autoComposerBandChordRoot == null ? NaN : Number(estado.autoComposerBandChordRoot); // null no es Do
    if (!Number.isFinite(raiz)) return null;
    const nota = ((raiz % 12) + 12) % 12;
    const viva = escalaViva();
    const grado = viva ? (((raiz - viva.tonica) % 12) + 12) % 12 : -1;
    const sitio = viva && viva.grados.length >= 7 ? viva.grados.indexOf(grado) : -1;
    if (sitio < 0) return [nota, (nota + 7) % 12];
    const subir = (saltos) => (nota + ((((viva.grados[(sitio + saltos) % viva.grados.length] - grado) % 12) + 12) % 12)) % 12;
    return [nota, subir(2), subir(4)];
  }

  /** Las notas (MIDI) que canta el robot: el acorde que suena (o el de reposo de la tonalidad), con la raíz abajo y repetida arriba. */
  function notasDelRobot() {
    const acorde = acordeQueSuena() || notasDeReposo() || [0, 7];
    const raiz = OCTAVA_DEL_ROBOT + acorde[0];
    return acorde.map((nota) => raiz + ((((nota - acorde[0]) % 12) + 12) % 12)).concat(raiz + 12);
  }

  // La voz que suena. Con frases largas, volver a tocar el pad la CORTA (como un sampler con
  // «choke»): mantenido, el redoble a tempo hace el tartamudeo de DJ en vez de amontonar voces.
  // Cada hueco corta solo lo suyo: dos voces distintas sí se pueden montar una encima de otra.
  const sonando = new Array(HUECOS).fill(null); // por hueco: los trozos del último golpe [{ fuente, ganancia }]

  /** Un trozo de voz en `cuando`, a `tasa` de velocidad; con `segundos`, solo el arranque (se apaga antes de acabar). */
  function sonarTrozo(ctx, buffer, salida, cuando, segundos, tasa, alAcabar) {
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.playbackRate.value = tasa;
    const ganancia = ctx.createGain();
    ganancia.gain.setValueAtTime(0, cuando); // entra en 4 ms (02-10): el móvil la corta en seco y el borde clicaba
    ganancia.gain.linearRampToValueAtTime(NIVEL, cuando + 0.004);
    fuente.connect(ganancia);
    ganancia.connect(salida);
    fuente.onended = () => {
      try {
        fuente.disconnect();
        ganancia.disconnect();
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'soltar un golpe de la voz del mando');
      }
      if (alAcabar) alAcabar();
    };
    if (segundos) {
      ganancia.gain.setTargetAtTime(0, cuando + segundos * LLENO_DEL_TROZO, CORTE_DE_LA_ANTERIOR_S);
      fuente.start(cuando, 0, segundos * tasa); // la duración se cuenta en segundos de grabación
    } else {
      fuente.start(cuando);
    }
    return { fuente: fuente, ganancia: ganancia };
  }

  /** Los pads «voz»…«voz4» (los llama mando-instrumento.js con el momento ya en su semicorchea). */
  function aDemanda(nombre, opciones) {
    const ctx = window.audioCtx;
    const hueco = huecoDe(nombre || 'voz');
    const voz = hueco === null ? null : voces[hueco];
    if (!ctx || !voz) return false;
    const compresor = salidaDeLaVoz(ctx);
    if (!compresor) return false;
    const pedido = opciones ? Number(opciones.cuando) : NaN;
    const cuando = Number.isFinite(pedido) && pedido > ctx.currentTime ? pedido : ctx.currentTime + 0.02;
    const modo = opciones && MODOS.indexOf(opciones.modo) >= 0 ? opciones.modo : 'entera';
    // Sin cadena propia (un contexto sin compresor) la voz va seca a donde iba.
    const salida = cadena && cadena.ctx === ctx ? tramoDeLosPads(ctx, compresor).entrada : compresor;
    ponerCaracter(cuando);
    let robotAnterior = null; // en un redoble de robot, el mismo vocoder sigue con el golpe nuevo (02-10)
    for (const anterior of sonando[hueco] || []) {
      try {
        anterior.ganancia.gain.setTargetAtTime(0, cuando, CORTE_DE_LA_ANTERIOR_S);
        anterior.fuente.stop(cuando + CORTE_DE_LA_ANTERIOR_S * 8);
        if (anterior.robot && modo === 'robot') robotAnterior = anterior.robot; else if (anterior.robot) anterior.robot.parar(cuando + CORTE_DE_LA_ANTERIOR_S * 8);
      } catch (e) {
        window.RedDeFallos?.avisar(e, 'cortar la voz anterior del mando');
      }
    }
    if (!opciones || opciones.sola !== true) ultimoPadAMano = ctx.currentTime;
    // El robot canta sus propias notas: la voz solo le pone las sílabas, a su velocidad.
    const tasa = modo === 'robot' ? 1 : Math.pow(2, semitonosDelGolpe(voz, modo) / 12);
    const estirada = modo === 'compas' ? vozACompas(ctx, voz, tasa) : null;
    const buffer = estirada || (modo === 'reves' ? vozDelReves(ctx, voz) : voz.buffer);
    const segundos = buffer.length / FRECUENCIA / tasa;
    const formas = window.MandoMovil.vozFormas;
    const robot = modo === 'robot' && formas ? ((robotAnterior && robotAnterior.seguir && robotAnterior.seguir(salida, notasDelRobot(), cuando, cuando + segundos)) || formas.montarRobot(ctx, salida, notasDelRobot(), cuando, cuando + segundos)) : null;
    const destino = robot ? robot.entrada : salida;
    const trozos = [];
    let empiezaLaVoz = cuando;
    if (modo === 'tartamudeo') {
      const paso = duracionDelPaso();
      for (let golpe = 0; golpe < GOLPES_DEL_TARTAMUDEO; golpe += 1) trozos.push(sonarTrozo(ctx, voz.buffer, destino, cuando + golpe * paso, paso, tasa, null));
      empiezaLaVoz = cuando + GOLPES_DEL_TARTAMUDEO * paso;
    }
    trozos.push(sonarTrozo(ctx, buffer, destino, empiezaLaVoz, null, tasa, () => {
      if (sonando[hueco] === trozos) sonando[hueco] = null;
    }));
    if (robot) trozos[trozos.length - 1].robot = robot;
    sonando[hueco] = trozos;
    apartarLaMusica(cuando, empiezaLaVoz + segundos, 'voz' + hueco); // cada hueco, su pedido: un golpe corto en otro no devuelve la música bajo una voz larga
    return true;
  }

  // --- LA SOLA ------------------------------------------------------------------------
  let ultimoPadAMano = -Infinity; // reloj de audio del último pad de voz tocado por una persona
  const sola = { activa: false, vuelta: 0, pasoVisto: null, enElCompasAnterior: null, seccionVista: undefined, turno: HUECOS - 1, ultimoLanzamiento: -Infinity };

  /** Lanza la siguiente voz que haya (por turnos entre los huecos con grabación). */
  function lanzarSola(modo, cuando) {
    for (let salto = 1; salto <= HUECOS; salto += 1) {
      const hueco = (sola.turno + salto) % HUECOS;
      if (!voces[hueco]) continue;
      sola.turno = hueco;
      sola.ultimoLanzamiento = cuando;
      aDemanda(hueco === 0 ? 'voz' : 'voz' + (hueco + 1), { cuando: cuando, modo: modo, sola: true });
      return;
    }
  }

  /** Un paso del bucle de la sola: mira el 16avo que el motor va a programar y decide si entra una voz. */
  function pasoDeLaSola(vuelta) {
    if (!sola.activa || vuelta !== sola.vuelta) return; // apagada, o ya hay otro bucle más nuevo
    window.MandoMovil.alSiguientePaso(() => pasoDeLaSola(vuelta));
    const estado = typeof state !== 'undefined' && state ? state : null;
    const ctx = window.audioCtx;
    if (!estado || !ctx || estado.playing === false) return;
    const paso = Math.round(Number(estado.step));
    const cuando = Number(estado.nextNoteTime);
    if (!Number.isFinite(paso) || !Number.isFinite(cuando) || paso === sola.pasoVisto) return;
    sola.pasoVisto = paso;
    const pasosPorCompas = Number(window.timeSignatureSystem?.stepsPerBar) || 16;
    const enElCompas = ((paso % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
    const seccion = estado.arrangementSectionName || estado.autoComposerBandSection || null;
    // El 1 del compás, visto o SALTADO: si el hilo se paró un momento (o la pestaña va con
    // temporizadores), entre dos miradas pueden pasar varios 16avos y el paso 0 no verse nunca.
    const pasoElUno = enElCompas === 0 || (sola.enElCompasAnterior !== null && enElCompas < sola.enElCompasAnterior);
    sola.enElCompasAnterior = enElCompas;
    const estrenaSeccion = pasoElUno && seccion !== sola.seccionVista;
    const primeraMirada = sola.seccionVista === undefined;
    if (estrenaSeccion || primeraMirada) sola.seccionVista = seccion;
    const compas = pasosPorCompas * duracionDelPaso();
    if (ctx.currentTime - ultimoPadAMano < DESCANSO_TRAS_UN_PAD_S || cuando - sola.ultimoLanzamiento < COMPASES_ENTRE_LANZAMIENTOS * compas) return;
    if (estrenaSeccion && !primeraMirada) {
      lanzarSola('entera', cuando);
      return;
    }
    const compasActual = Math.floor((Number(estado.playbackStepCounter) || 0) / pasosPorCompas);
    if (enElCompas === pasosPorCompas - GOLPES_DEL_TARTAMUDEO && (compasActual + 1) % COMPASES_DE_LA_FRASE === 0) lanzarSola('tartamudeo', cuando);
  }

  function ponerSola(activa) {
    if (activa === sola.activa) return;
    sola.activa = activa;
    sola.vuelta += 1;
    sola.pasoVisto = null;
    sola.enElCompasAnterior = null;
    sola.seccionVista = undefined;
    if (activa && window.MandoMovil && typeof window.MandoMovil.alSiguientePaso === 'function') pasoDeLaSola(sola.vuelta);
    // Va en el `estado`: con varios móviles, el botón de cada uno dice la verdad (antes cada uno creía lo suyo).
    if (window.MandoMovil && typeof window.MandoMovil.enviarEstado === 'function') window.MandoMovil.enviarEstado();
  }

  /**
   * La entrada de la cadena de pads para lo que no es voz (01-10: sirena, airhorn, zap y reverse
   * del mando): el mismo eco y la misma sala del género, el compresor y el máster. Null si no hay.
   */
  function entradaDeLosPads(cuando, seca, conEcoSeguro) {
    const ctx = window.audioCtx;
    const compresor = ctx ? salidaDeLaVoz(ctx) : null;
    if (!compresor || !cadena || cadena.ctx !== ctx) return null;
    if (seca) return compresor; // el impacto: su sub no pasaría el filtro del carácter
    const entrada = tramoDeLosPads(ctx, compresor, conEcoSeguro === true ? 'pistas' : 'pads').entrada;
    ponerCaracter(cuando, conEcoSeguro === true); // las grabaciones con efectos: su tramo, con el eco garantizado
    return entrada;
  }

  /**
   * La canción (música y batería) se calla de `desde` a `hasta`: el tape stop y el backspin del
   * mando la paran de verdad (dj-scratch.js pone la cola que cae; aquí, el silencio debajo).
   */
  function callarLaCancion(desde, hasta) {
    const ctx = window.audioCtx;
    if (!ctx || !salidaDeLaVoz(ctx) || !cadena) return;
    for (const param of cadena.apartes) window.MandoMovil.aparte.pedir(cadena.ctx, param, 'frenado', 1, desde, ATAQUE_DEL_FRENADO_S, hasta, VUELTA_DEL_FRENADO_S);
  }

  /** El pánico (mando-permisos.js): calla las voces que suenan y deja de lanzarlas solo. */
  function callarTodo() {
    ponerSola(false);
    const ctx = window.audioCtx;
    const ahora = ctx ? ctx.currentTime : 0;
    for (let hueco = 0; hueco < HUECOS; hueco += 1) {
      for (const trozo of sonando[hueco] || []) {
        try {
          trozo.ganancia.gain.setTargetAtTime(0, ahora, CORTE_DE_LA_ANTERIOR_S);
          trozo.fuente.stop(ahora + CORTE_DE_LA_ANTERIOR_S * 8);
          if (trozo.robot) trozo.robot.parar(ahora + CORTE_DE_LA_ANTERIOR_S * 8);
        } catch (e) {
          window.RedDeFallos?.avisar(e, 'callar una voz del mando');
        }
      }
      sonando[hueco] = null;
    }
  }

  function soltar() {
    // Las grabaciones a medias NO se tiran: esto salta cuando se va CUALQUIER móvil, y la subida
    // de otro que sigue conectado se quedaba coja. Las que no acaben, las desplaza el tope.
    // Sin NINGÚN móvil, Ravero no lanza nada por su cuenta. Si se va uno y quedan otros, sigue:
    // antes se apagaba sin avisar al que se quedaba, que seguía con su botón encendido.
    const puente = window.MandoMovil;
    if (!puente || typeof puente.mandos !== 'function' || puente.mandos() === 0) ponerSola(false);
  }

  // Cuelga del MandoMovil que crea el puente (existe ya cuando llega el encendido): sin global nuevo.
  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente || !puente.extensiones) return;
    puente.extensiones.voz = { recibir: recibir, soltar: soltar };
    puente.voz = {
      aDemanda: aDemanda,
      buffer: (hueco) => {
        const voz = voces[huecoDe(hueco === undefined ? 0 : hueco) ?? 0];
        return voz ? voz.buffer : null;
      },
      salida: salidaDeLaVoz, // la del plato: seca, sin el carácter de los pads
      callarTodo: callarTodo, // el pánico del máster: ninguna voz sonando y Ravero no lanza más
      caracter: caracterDelGenero,
      entradaDeLosPads: entradaDeLosPads,
      apartarLaMusica: apartarLaMusica, // las pistas largas con efectos (mando-pistas.js), con su propio `quien`
      notasDelRobot: notasDelRobot,
      // El acorde que tocan los instrumentos del móvil: con la radio, el del compás que SUENA (15-11, MandoMovil.loQueSuena);
      // `acordeDelMotor`, el del compás que compone el motor (la foto que guarda la radio al renderizar).
      acorde: () => {
        const suena = window.MandoMovil && typeof window.MandoMovil.loQueSuena === 'function' ? window.MandoMovil.loQueSuena() : null;
        return suena && Array.isArray(suena.acorde) ? suena.acorde.slice() : acordeQueSuena();
      },
      acordeDelMotor: acordeQueSuena,
      escala: escalaViva, // la escala que suena: a ella se afinan las grabaciones (mando-afinado.js)
      callarLaCancion: callarLaCancion,
      sola: () => sola.activa,
      tono: (hueco) => (voces[huecoDe(hueco === undefined ? 0 : hueco) ?? 0] || { tono: null }).tono,
      huecos: HUECOS,
    };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
