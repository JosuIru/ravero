/**
 * EL DIÁLOGO DE LAS MÁQUINAS 🛰 (2026-12-26, el usuario: «los diálogos entre máquinas aún no parecen diálogos entre máquinas. Es más
 * un arpegio de un órgano eléctrico con un poco de reverb»).
 *
 * Tenía razón en las dos cosas. El lead de órbita tiraba carreras de cuartas y quintas clavadas a la rejilla (un arpegio), y la
 * constelación que «conversaba» por debajo eran pitidos de tono FIJO sorteados cada vez: ni voz, ni palabras, ni nadie que esperase
 * respuesta. Lo que el oído reconoce como habla, aunque no entienda el idioma, es otra cosa:
 *   · ENTONACIÓN: el tono se desliza dentro de cada sílaba; la pregunta acaba subiendo, la respuesta acaba cayendo.
 *   · SÍLABAS que no van a compás. A compás entra quien toma la palabra; dentro de la frase, cada uno habla a su paso.
 *   · PALABRAS: cada máquina tiene un NOMBRE y cinco palabras por canción. Al volver una y otra vez, suenan a idioma.
 *   · TURNOS: una pregunta, calla y ESPERA; la otra contesta empezando por la última palabra que ha oído, con su propia voz.
 *   · DOS CUERPOS que no se confunden: cada una con su timbre, su sitio en el estéreo y su distancia.
 * Y una historia: en la intro una llama y nadie contesta; en el groove charlan; en la subida se pisan y dan la alarma; en el pico se
 * lanzan una palabra cada una, a golpe de compás; en el break hablan largo; en el outro se despiden y la última llamada queda sin respuesta.
 *
 * Las cuatro voces:
 *   nodriza · garganta de robot: sierra en la tónica por tres formantes que van de vocal en vocal, con la voz partida por un anillo.
 *   sonda   · el droide: silbidos que saltan y trinos rápidos.
 *   módem   · dos tonos que conmutan bit a bit, los 1070/1270 y 2025/2225 Hz de los módems de verdad.
 *   baliza  · la lejana: silbos largos que se doblan, casi todo eco.
 *
 * Quién habla con quién lo dice orbita-paisajes.js (`pareja`, `charla`, `desafinar`). Sin estado: canción y compás lo deciden todo, así
 * que la radio por trozos y el directo dicen lo mismo, y el lead (computo-de-nave.js) puede preguntar si le toca callar (`hayDialogo`).
 * Un oscilador por frase, no por sílaba: órbita ya va justa de procesador. Cuelga de OrbitaVacio (sin global nuevo).
 *
 * FLOTAN, Y EN EL TONO DE LA CANCIÓN (2026-12-27, el usuario: «que parezcan más flotantes en el espacio, más espectrales», «la música
 * espectral, espacial, pero consistente»). Hablaban bien pero desde un punto fijo, secas, y tres de las cuatro en una altura propia
 * que no era la de la canción. Ahora:
 *   · sonda y baliza giran alrededor de la tónica o la quinta más cercana a su voz (el módem conserva sus tonos de módem de verdad);
 *   · cada frase DERIVA: cruza el estéreo y se acerca o se aleja mientras se dice (más apagada y con más cola cuanto más lejos);
 *   · y deja una ESTELA: dos cuerdas que resuenan en la tónica y en la quinta de la canción, con todos sus armónicos. La voz que
 *     pasa por ellas solo enciende lo que coincide con el tono, así que detrás de cada sílaba queda un halo afinado con los colchones.
 * Cuánto de cada cosa lo dice la cara (`lejania`, `deriva`, `estela` en orbita-paisajes.js): la sala de máquinas sigue seca y cerca.
 */
(function () {
  'use strict';

  const COMPASES_DE_LA_ESCENA = 8;
  const PALABRAS_POR_MAQUINA = 5;
  // 0,2 se perdía en la mezcla de rave: con 0,32 la voz sale por encima del colchón en su zona y el bombo sigue mandando.
  const NIVEL_DEL_DIALOGO = 0.32;
  const FASES_DE_PICO = /^(peak|final|drop|chorus)$/;

  // `grave`: Hz del centro de su voz; `octavas`: cuánto se mueve al entonar; `paso`: lo que alarga cada sílaba.
  const MAQUINAS = {
    nodriza: { grave: 0, octavas: 0.55, paso: 1.35, distancia: 0.12, nivel: 1.5 },   // `grave` 0 = la tónica de la canción
    sonda: { grave: 1450, octavas: 1.25, paso: 0.8, distancia: 0.2, nivel: 0.62 },
    modem: { grave: 1070, octavas: 0, paso: 1, distancia: 0.35, nivel: 0.4 },
    baliza: { grave: 1050, octavas: 0.8, paso: 2.3, distancia: 0.85, nivel: 0.75 },
  };
  const FORMANTES = [[730, 1090, 2440], [530, 1840, 2480], [300, 2250, 2900], [500, 900, 2400], [320, 800, 2240]];   // a e i o u
  const TONOS_DEL_MODEM = [[1070, 1270], [2025, 2225]];
  const BITS_POR_SEGUNDO = 75;

  // Ocho compases de conversación. `a` abre y `b` contesta; «a+b» = los dos en el mismo compás, medio cada uno.
  const ESCENAS = {
    intro: [['a:llama', '', '', '', 'a:insiste', '', '', ''], ['a:llama', '', '', 'b:acuse', '', 'a:pregunta', 'b:contesta', '']],
    groove: [
      ['a:pregunta', 'b:contesta', '', '', 'b:pregunta', 'a:afirma', '', ''],
      ['a:pregunta', 'b:duda', 'a:insiste', 'b:contesta', '', '', 'a:acuse', ''],
      ['b:llama', 'a:acuse', 'b:cuenta', 'a:duda', '', 'a:pregunta', 'b:afirma', ''],
    ],
    build: [['a:pregunta', 'b:contesta', 'b:pregunta', 'a:contesta', 'a+b', 'b+a', 'a:alarma', 'b:alarma']],
    peak: [['a+b', '', '', '', 'b+a', '', '', ''], ['a+b', '', 'a+b', '', '', '', 'b:alarma', '']],
    break: [
      ['a:llama', 'b:contesta', '', 'a:cuenta', 'b:duda', 'a:pregunta', '', 'b:afirma'],
      ['b:cuenta', 'a:acuse', 'b:pregunta', '', 'a:duda', 'b:insiste', 'a:contesta', ''],
    ],
    outro: [['a:despide', 'b:despide', '', '', 'a:llama', '', '', '']],
  };

  // La estela: realimentación de las dos cuerdas (0,97 ≈ un segundo de halo) y lo que dura de más cada vuelta del lazo, que
  // hay que descontar para que la cuerda suene en su nota (un bloque de 128 muestras, ver lazo-corto.js, y media del filtro).
  const REALIMENTACION_DE_LA_ESTELA = 0.97;
  const MUESTRAS_DE_MAS_POR_VUELTA = 128.5;
  const NIVEL_DE_LA_ESTELA = 0.9;

  const estado = { ctx: null, canales: null, eco: null, ruido: null, estela: null };
  const contadores = { frases: 0, ultima: '' };

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  function dado(...partes) {
    let mezcla = 2166136261;
    for (const parte of partes) for (const letra of `${parte}|`) mezcla = Math.imul(mezcla ^ letra.charCodeAt(0), 16777619);
    mezcla = Math.imul(mezcla ^ (mezcla >>> 15), 2246822507);
    return ((mezcla ^ (mezcla >>> 13)) >>> 0) / 4294967296;
  }

  // ── Qué se dice ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // Una sílaba: dónde empieza y cuánto gira el tono (−1..1 de la voz de quien la diga), cuánto dura, si trina y de qué vocal a cuál va.
  function silaba(cancion, maquina, palabra, indice) {
    const tirada = (nombre) => dado(cancion, maquina, palabra, indice, nombre);
    return {
      alto: (tirada('alto') * 2 - 1) * 0.55, giro: (tirada('giro') * 2 - 1) * 0.6, dura: 0.07 + 0.11 * tirada('dura') ** 1.5,
      trina: tirada('trina') < 0.28, desdeVocal: Math.floor(tirada('v0') * 5), hastaVocal: Math.floor(tirada('v1') * 5), hueco: 0.018 + 0.03 * tirada('hueco'),
    };
  }
  /** Una palabra del vocabulario de esa máquina en esta canción; la 0 es su nombre. */
  function palabraDe(cancion, maquina, cual) {
    const silabas = cual === 0 ? 2 : 1 + Math.floor(dado(cancion, maquina, cual, 'largo') * 3);
    return Array.from({ length: silabas }, (_, indice) => silaba(cancion, maquina, cual, indice));
  }
  const conFinal = (palabras, cambio) => palabras.map((palabra, i) => palabra.map((sonido, j) => (
    i === palabras.length - 1 && j === palabra.length - 1 ? { ...sonido, ...cambio(sonido) } : sonido)));
  const subiendo = (sonido) => ({ alto: 0.05, giro: 0.95, dura: Math.max(0.17, sonido.dura * 1.3), trina: false, hastaVocal: 2 });
  const cayendo = (sonido) => ({ alto: 0.15, giro: -0.85, dura: Math.max(0.15, sonido.dura * 1.2), trina: false, hastaVocal: 3 });
  const movida = (palabras, alto, prisa) => palabras.map((palabra) => palabra.map((sonido) => ({ ...sonido, alto: sonido.alto + alto, dura: sonido.dura * prisa, hueco: sonido.hueco * prisa })));

  function fraseDe(turno, cancion) {
    const { acto, quien, otra, escena, turno: vez } = turno;
    const elegir = (maquina, vez) => palabraDe(cancion, maquina, 1 + Math.floor(dado(cancion, escena, maquina, vez) * (PALABRAS_POR_MAQUINA - 1)));
    // La pregunta es la misma para quien la hace, para quien la repite y para quien la contesta.
    const pregunta = (maquina, aQuien) => conFinal([palabraDe(cancion, aQuien, 0), elegir(maquina, 'p1'), elegir(maquina, 'p2')], subiendo);
    const actos = {
      llama: () => conFinal([palabraDe(cancion, otra, 0), palabraDe(cancion, otra, 0)], subiendo),
      pregunta: () => pregunta(quien, otra),
      insiste: () => movida(pregunta(quien, otra), 0.3, 0.8),
      contesta: () => conFinal([pregunta(otra, quien)[2], elegir(quien, 'r1'), elegir(quien, `r2-${vez}`)], cayendo),
      afirma: () => { const corta = { ...silaba(cancion, quien, 'si', 0), dura: 0.09, trina: false }; return conFinal([[{ ...corta, alto: 0.35, giro: -0.1 }], [{ ...corta, alto: 0.1, giro: -0.3 }]], cayendo); },
      acuse: () => { const corta = { ...silaba(cancion, quien, 'ok', 0), dura: 0.06, giro: 0.12, trina: false }; return [[corta, { ...corta, alto: corta.alto + 0.25 }]]; },
      duda: () => [[{ ...silaba(cancion, quien, 'mm', 0), alto: -0.45, giro: 0.22, dura: 0.3, trina: true, desdeVocal: 4, hastaVocal: 3, hueco: 0.12 }], conFinal([elegir(quien, 'd1')], subiendo)[0]],
      cuenta: () => conFinal([palabraDe(cancion, quien, 0), elegir(quien, 'c1'), elegir(quien, 'c2'), elegir(quien, 'c3'), elegir(quien, 'c4')], cayendo),
      alarma: () => [0, 0.22, 0.44].flatMap((alto) => movida([palabraDe(cancion, quien, 0)], alto, 0.7)),
      despide: () => conFinal([palabraDe(cancion, otra, 0), elegir(quien, 'f1')], (sonido) => ({ ...cayendo(sonido), dura: 0.42, giro: -1 })),
      sentencia: () => [turno.golpes.map(({ silaba: sonido }) => ({ ...sonido, trina: false }))],
      corta: () => conFinal([palabraDe(cancion, quien, 0)], vez === 0 ? subiendo : cayendo),
    };
    return (actos[acto] || actos.acuse)();
  }

  // ── Cuándo se dice ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  const faseEn = (compas) => String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '').toLowerCase();
  function compasDeLaFase(compas) {
    const fase = faseEn(compas);
    let atras = 0;
    while (atras < 64 && compas - atras > 0 && faseEn(compas - atras - 1) === fase) atras += 1;
    return atras;
  }
  function parejaDeLaCancion(cancion) {
    const pareja = window.OrbitaVacio?.paisajeDeLaCara?.()?.pareja || ['nodriza', 'sonda'];
    return dado(cancion, 'abre') < 0.5 ? pareja : [pareja[1], pareja[0]];   // cada canción la abre una
  }
  /** Los turnos de ese compás: [{ quien, otra, acto, paso, escena, turno, tope }]. */
  function turnosDelCompas(compas) {
    if (!window.isIngravidezOrbitaMode?.()) return [];
    const cancion = numeroDeCancion();
    const [a, b] = parejaDeLaCancion(cancion);
    const pelea = window.OrbitaVacio?.turnosDeLaPelea?.(compas, [a, b]);   // orbita-pelea.js: en las caras macarras, camino del pico se gritan
    if (pelea) return pelea;
    if (window.OrbitaVacio?.enApagon?.(compas)) {   // la nave a oscuras: una llama, y no contesta nadie
      return window.OrbitaVacio.enApagon(compas - 1) ? [] : [{ quien: a, otra: b, acto: 'llama', paso: 4, escena: 'apagon', turno: 0, tope: 1.5 }];
    }
    const fase = faseEn(compas);
    const escenas = ESCENAS[FASES_DE_PICO.test(fase) ? 'peak' : fase] || ESCENAS.groove;
    const enLaFase = compasDeLaFase(compas);
    const vuelta = Math.floor(enLaFase / COMPASES_DE_LA_ESCENA);
    const escena = `${fase}-${compas - enLaFase}-${vuelta}`;
    const charla = window.OrbitaVacio?.paisajeDeLaCara?.()?.charla ?? 1;
    // La primera escena de cada sección siempre se oye; las siguientes, según lo habladora que sea la cara.
    if (vuelta > 0 && dado(cancion, escena, 'hablan') > 0.35 + 0.6 * charla) return [];
    const guion = escenas[(Math.floor(dado(cancion, fase, 'guion') * escenas.length) + vuelta) % escenas.length][enLaFase % COMPASES_DE_LA_ESCENA];
    if (!guion) return [];
    if (guion.includes('+')) {
      const orden = guion === 'a+b' ? [[a, b], [b, a]] : [[b, a], [a, b]];
      return orden.map(([quien, otra], turno) => ({ quien, otra, acto: 'corta', paso: turno * 8 + 2, escena, turno, tope: 0.36 }));
    }
    const [letra, acto] = guion.split(':');
    const [quien, otra] = letra === 'a' ? [a, b] : [b, a];
    // Quien contesta desde lejos tarda más: la espera es media conversación.
    const paso = letra === 'a' ? 2 : 2 + Math.round(4 * MAQUINAS[quien].distancia);
    return [{ quien, otra, acto, paso, escena, turno: enLaFase % COMPASES_DE_LA_ESCENA, tope: 1.15 }];
  }

  // ── Con qué voz ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  function construir(ctx, salida) {
    if (estado.ctx === ctx && estado.canales && estado.salida === salida) {
      if (!estado.estela) {   // se apagó al salir de órbita: se vuelve a montar y los canales que ya existían se enchufan a la nueva
        estado.estela = construirEstela(ctx, salida);
        if (estado.estela) for (const canal of Object.values(estado.canales)) { canal.aLaEstela.disconnect(); canal.aLaEstela.connect(estado.estela.entrada); }
      }
      return;
    }
    const ruido = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const datos = ruido.getChannelData(0);
    for (let i = 0; i < datos.length; i += 1) datos[i] = window.AzarDeAudio.tirar() * 2 - 1;
    // Un eco para las cuatro, y oscuro: la voz va seca y cerca, y solo la baliza vive en él. Con mucha sala las sílabas se pegaban.
    const eco = ctx.createDelay(1.5);
    eco.delayTime.value = 0.43;
    const vuelta = ctx.createGain();
    vuelta.gain.value = 0.3;
    const apagado = ctx.createBiquadFilter();
    apagado.type = 'lowpass'; apagado.frequency.value = 1900;
    eco.connect(apagado); apagado.connect(vuelta); vuelta.connect(eco); apagado.connect(salida);
    apagarEstela();
    Object.assign(estado, { ctx, eco, ruido, canales: {}, salida, estela: construirEstela(ctx, salida) });
  }

  // Dos cuerdas, una en la tónica y otra en la quinta de abajo, cada una a un lado. La entrada va dividida por lo que la cuerda
  // multiplica al resonar: lo que coincide con el tono sale como entró y lo demás casi no suena. Sin eso, la nodriza —una sierra en
  // la tónica— se apilaba vuelta tras vuelta.
  function construirEstela(ctx, salida) {
    if (!window.LazoCorto) return null;
    const entrada = ctx.createGain();
    entrada.gain.value = 1 - REALIMENTACION_DE_LA_ESTELA;
    const sinBarro = ctx.createBiquadFilter();
    sinBarro.type = 'highpass'; sinBarro.frequency.value = 300;
    const nivel = ctx.createGain();
    nivel.gain.value = NIVEL_DE_LA_ESTELA;
    sinBarro.connect(nivel); nivel.connect(salida);
    const cuerdas = [-0.6, 0.6].map((lado) => {
      const cuerda = window.LazoCorto.crear(ctx, { segundos: 0.005, realimentacion: REALIMENTACION_DE_LA_ESTELA, b: [0.5, 0.5], a: [1], toma: 'filtro' });
      const sitio = ctx.createStereoPanner();
      sitio.pan.value = lado;
      entrada.connect(cuerda.entrada); cuerda.salida.connect(sitio); sitio.connect(sinBarro);
      return cuerda;
    });
    return { entrada, cuerdas, nivel, afinadaEn: -1 };
  }
  function afinarEstela(cuando) {
    const { estela, ctx } = estado;
    const tonica = claseDeLaTonica();
    if (!estela || estela.afinadaEn === tonica) return;
    estela.afinadaEn = tonica;
    const enLaOctava = 48 + tonica;   // Do3-Si3: por debajo de las voces, para que sus armónicos caigan donde ellas hablan
    [enLaOctava, enLaOctava - 5].forEach((nota, cual) => {
      estela.cuerdas[cual].delayTime.setValueAtTime(Math.max(0.0005, 1 / hzDeLaNota(nota) - MUESTRAS_DE_MAS_POR_VUELTA / ctx.sampleRate), cuando);
    });
  }
  // Un lazo en worklet sigue trabajando aunque nadie lo oiga (lazo-corto.js): al salir de órbita se apaga.
  function apagarEstela() {
    const { estela } = estado;
    if (!estela) return;
    for (const cuerda of estela.cuerdas) cuerda.apagar();
    try { estela.nivel.disconnect(); } catch (_e) { window.RedDeFallos?.anotar?.(_e, 'contexto ya cerrado'); }
    estado.estela = null;
  }
  // Un canal por máquina, montado la primera vez que habla: su distancia, su sitio y, en la nodriza, su garganta.
  function canalDe(nombre) {
    const { ctx, canales, eco, salida, estela } = estado;
    if (canales[nombre]) return canales[nombre];
    const maquina = MAQUINAS[nombre];
    const entrada = ctx.createGain();
    const radio = ctx.createBiquadFilter();
    radio.type = 'highpass'; radio.frequency.value = 220;
    const lejos = ctx.createBiquadFilter();
    lejos.type = 'lowpass'; lejos.frequency.value = 7200 - 5000 * maquina.distancia;
    const paneo = ctx.createStereoPanner();
    const seco = ctx.createGain();
    const alEco = ctx.createGain();
    alEco.gain.value = 0.08 + 0.7 * maquina.distancia;
    const aLaEstela = ctx.createGain();
    aLaEstela.gain.value = 0;
    const canal = { entrada, paneo, lejos, seco, alEco, aLaEstela, formantes: null };
    if (nombre === 'nodriza') {
      canal.formantes = [1, 0.75, 0.4].map((nivel) => {
        const formante = ctx.createBiquadFilter();
        formante.type = 'bandpass'; formante.Q.value = 9;
        const peso = ctx.createGain(); peso.gain.value = nivel * 2.6;
        entrada.connect(formante); formante.connect(peso); peso.connect(radio);
        return formante;
      });
    } else entrada.connect(radio);
    radio.connect(lejos); lejos.connect(paneo); paneo.connect(seco); seco.connect(salida);
    paneo.connect(alEco); alEco.connect(eco);
    lejos.connect(aLaEstela);
    if (estela) aLaEstela.connect(estela.entrada);
    canales[nombre] = canal;
    return canal;
  }

  const claseDeLaTonica = () => ((Math.round(Number((window.state || {}).autoComposerPhraseRoot) || 69)) % 12 + 12) % 12;
  const hzDeLaNota = (nota) => 440 * 2 ** ((nota - 69) / 12);
  // La tónica o la quinta que le queda más cerca a esa voz: la máquina sigue en su registro, pero gira alrededor de una nota del tono.
  function notaDelTonoJuntoA(hercios) {
    const tonica = claseDeLaTonica();
    const nota = 69 + 12 * Math.log2(hercios / 440);
    let mejor = null;
    for (let candidata = Math.floor(nota) - 6; candidata <= Math.ceil(nota) + 6; candidata += 1) {
      const grado = ((candidata - tonica) % 12 + 12) % 12;
      if ((grado === 0 || grado === 7) && (mejor === null || Math.abs(candidata - nota) < Math.abs(mejor - nota))) mejor = candidata;
    }
    return mejor;
  }
  const centroDe = (nombre) => {
    if (nombre === 'modem') return MAQUINAS[nombre].grave;   // sus tonos son los de los módems de verdad: no se afinan
    if (MAQUINAS[nombre].grave) return hzDeLaNota(notaDelTonoJuntoA(MAQUINAS[nombre].grave));
    const tonica = claseDeLaTonica();
    return hzDeLaNota(43 + ((tonica - 43) % 12 + 12) % 12);   // Sol2-Fa♯3: voz de pecho, en el tono de la canción
  };

  // Dónde está la voz mientras dice la frase. La cara pone la lejanía y cuánto se mueve; el dado de la frase, hacia dónde.
  const sitioEntre = (valor) => Math.max(-1, Math.min(1, valor));
  function colocar(canal, turno, lado, cuando, fin) {
    const paisaje = window.OrbitaVacio?.paisajeDeLaCara?.() || {};
    const lejania = paisaje.lejania || 0;
    const deriva = turno.golpes ? 0 : (paisaje.deriva || 0);   // la palabra clavada al bajo no se mueve: es un golpe
    const tirada = (nombre) => dado(numeroDeCancion(), turno.escena, turno.turno, turno.quien, nombre);
    const distancia = Math.min(1, MAQUINAS[turno.quien].distancia + 0.6 * lejania);
    const viaje = 0.25 * deriva * (tirada('se-aleja') < 0.5 ? -1 : 1);
    const brillo = (lejos) => 7200 - 5000 * Math.max(0, Math.min(1, lejos));
    const desde = sitioEntre(lado + 0.5 * deriva * (tirada('sale') * 2 - 1));
    // Quien sale de un lado viaja hacia el otro; quien sale del centro, a donde diga el dado.
    const sentido = desde > 0.2 ? -1 : desde < -0.2 ? 1 : (tirada('va') < 0.5 ? -1 : 1);
    const hasta = sitioEntre(desde + 0.7 * deriva * sentido);
    const antes = cuando - 0.02;
    canal.paneo.pan.setValueAtTime(desde, antes);
    canal.paneo.pan.linearRampToValueAtTime(hasta, fin);
    canal.lejos.frequency.setValueAtTime(brillo(distancia - viaje), antes);
    canal.lejos.frequency.linearRampToValueAtTime(brillo(distancia + viaje), fin);
    canal.seco.gain.setValueAtTime(1 - 0.45 * lejania, antes);
    canal.alEco.gain.setValueAtTime(0.08 + 0.7 * distancia, antes);
    canal.aLaEstela.gain.setValueAtTime((paisaje.estela || 0) * (0.6 + 0.4 * distancia), antes);
    afinarEstela(antes);
  }

  function entonar(canal, voz, nombre, sonidos, desafinar) {
    const { ctx } = estado;
    const maquina = MAQUINAS[nombre];
    const centro = centroDe(nombre);
    const hercios = (altura) => Math.max(70, Math.min(5200, centro * 2 ** (altura * maquina.octavas)));
    for (const [indice, sonido] of sonidos.entries()) {
      const { cuando, dura } = sonido;
      const torcido = desafinar ? (dado(numeroDeCancion(), nombre, indice, cuando.toFixed(1)) * 2 - 1) * desafinar * 3 : 0;
      voz.gain.setValueAtTime(0.0001, cuando);
      voz.gain.linearRampToValueAtTime(1, cuando + 0.01);
      voz.gain.setValueAtTime(0.85, cuando + dura * 0.7);
      voz.gain.linearRampToValueAtTime(0.0001, cuando + dura);
      if (nombre === 'modem') {
        const par = TONOS_DEL_MODEM[sonido.alto > 0 ? 1 : 0];
        for (let bit = 0; bit < dura * BITS_POR_SEGUNDO; bit += 1) canal.tono.setValueAtTime(par[dado(sonido.alto, sonido.giro, bit) < 0.5 ? 0 : 1] * (1 + torcido), cuando + bit / BITS_POR_SEGUNDO);
        continue;
      }
      const desde = hercios(sonido.alto + torcido);
      const hasta = hercios(sonido.alto + sonido.giro + torcido);
      canal.tono.setValueAtTime(desde, cuando);
      // La entonación no es una rampa: aguanta el arranque y se dobla hacia el final, como una voz.
      canal.tono.exponentialRampToValueAtTime(desde * (hasta / desde) ** 0.3, cuando + dura * 0.5);
      canal.tono.exponentialRampToValueAtTime(hasta, cuando + dura * 0.95);
      canal.trino.setValueAtTime(sonido.trina ? desde * (nombre === 'sonda' ? 0.22 : 0.05) : 0, cuando);
      if (canal.formantes) canal.formantes.forEach((formante, cual) => {
        formante.frequency.setValueAtTime(FORMANTES[sonido.desdeVocal][cual], cuando);
        formante.frequency.linearRampToValueAtTime(FORMANTES[sonido.hastaVocal][cual], cuando + dura * 0.8);
      });
    }
    return ctx;
  }

  // El chasquido de abrir y cerrar el canal: sin él son pitidos; con él, una transmisión.
  function chasquido(canal, cuando, nivel) {
    const { ctx, ruido } = estado;
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    const envolvente = ctx.createGain();
    envolvente.gain.setValueAtTime(nivel, cuando);
    envolvente.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.028);
    fuente.connect(envolvente); envolvente.connect(canal.entrada);
    fuente.start(cuando); fuente.stop(cuando + 0.035);
  }

  function decir(turno, cuando, lado, nivelDeLaFase, duracionPaso) {
    const { ctx } = estado;
    const { quien, acto, tope, golpes } = turno;
    const maquina = MAQUINAS[quien];
    const desafinar = window.OrbitaVacio?.paisajeDeLaCara?.()?.desafinar || 0;
    const sonidos = [];
    let reloj = 0;
    for (const palabra of fraseDe(turno, numeroDeCancion())) {
      for (const sonido of palabra) {
        sonidos.push({ ...sonido, cuando: cuando + reloj, dura: sonido.dura * maquina.paso });
        reloj += (sonido.dura + sonido.hueco) * maquina.paso;
      }
      reloj += 0.055 * maquina.paso;   // entre palabras se respira
    }
    // Si no cabe en su turno habla más deprisa; nunca se corta una frase a medias, que se perdería la entonación del final.
    const largo = reloj;
    const prisa = Math.min(1, tope / largo);
    for (const sonido of sonidos) { sonido.cuando = cuando + (sonido.cuando - cuando) * prisa; sonido.dura = Math.max(0.03, sonido.dura * prisa); }
    let fin = cuando + largo * prisa;
    if (golpes) {   // la palabra clavada a la rejilla: cada sílaba cae donde luego caerá el bajo
      golpes.forEach(({ paso, largo: pasos }, indice) => Object.assign(sonidos[indice], { cuando: cuando + paso * duracionPaso, dura: Math.min(pasos, 2) * duracionPaso * 0.75 }));
      fin = cuando + 16 * duracionPaso;
    }

    const canal = canalDe(quien);
    colocar(canal, turno, lado, cuando, fin);
    const oscilador = ctx.createOscillator();
    oscilador.type = { nodriza: 'sawtooth', sonda: 'triangle', modem: 'square', baliza: 'sine' }[quien];
    const trino = ctx.createOscillator();
    trino.type = quien === 'sonda' ? 'square' : 'sine';
    trino.frequency.value = quien === 'sonda' ? 24 : 6.5;
    const hondura = ctx.createGain();
    hondura.gain.value = 0;
    trino.connect(hondura); hondura.connect(oscilador.frequency);
    const voz = ctx.createGain();
    voz.gain.value = 0.0001;
    const nivel = ctx.createGain();
    nivel.gain.value = NIVEL_DEL_DIALOGO * maquina.nivel * nivelDeLaFase * (turno.volumen || 1);
    oscilador.connect(voz); voz.connect(nivel);
    nivel.connect(turno.rotura ? window.OrbitaVacio.gargantaRota(ctx, canal, estado.salida, turno.rotura, cuando - 0.01) : canal.entrada);
    const propios = [oscilador, trino];
    if (quien === 'nodriza') {   // el anillo que le parte la voz: robot, no persona
      const anillo = ctx.createOscillator();
      anillo.frequency.value = 47;
      const profundidad = ctx.createGain();
      profundidad.gain.value = nivel.gain.value * 0.55;
      anillo.connect(profundidad); profundidad.connect(nivel.gain);
      propios.push(anillo);
    }
    entonar({ tono: oscilador.frequency, trino: hondura.gain, formantes: canal.formantes }, voz, quien, sonidos, desafinar);
    const nivelDelChasquido = NIVEL_DEL_DIALOGO * 0.3 * nivelDeLaFase;
    chasquido(canal, cuando - 0.03, nivelDelChasquido);
    chasquido(canal, fin + 0.01, nivelDelChasquido * 0.7);
    for (const propio of propios) { propio.start(cuando - 0.01); propio.stop(fin + 0.05); }
    contadores.frases += 1;
    contadores.ultima = `${quien}:${acto}`;
  }

  // En el break hablan ellas; en el pico son un golpe más del baile.
  const NIVEL_POR_FASE = { intro: 0.9, break: 1.25, outro: 1, build: 1.05 };
  function aplicarDialogo(ctx, salida, compas, inicioCompas, duracionPaso) {
    const turnos = salida ? turnosDelCompas(compas) : [];
    if (!turnos.length) return;
    construir(ctx, salida);
    const [a] = parejaDeLaCancion(numeroDeCancion());
    const nivel = NIVEL_POR_FASE[faseEn(compas)] ?? 1;
    for (const turno of turnos) decir(turno, inicioCompas + turno.paso * duracionPaso, turno.golpes ? 0 : (turno.quien === a ? -0.55 : 0.55), nivel, duracionPaso);
  }

  // Quien pregunta sin decir compás está componiendo el que viene (ver orbita-telemetry.js).
  const compasQueSeCompone = () => Math.floor((Math.max(0, Number((window.state || {}).playbackStepCounter) || 0) + 1) / window.STEPS);
  if (window.OrbitaVacio) Object.assign(window.OrbitaVacio, { vocabulario: { dado, palabraDe }, aplicarDialogo, apagarDialogo: apagarEstela, hayDialogo: (compas = compasQueSeCompone()) => turnosDelCompas(compas).length > 0, turnosDelCompas, estadoDelDialogo: () => ({ ...contadores }) });
})();
