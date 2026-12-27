/**
 * LA PELEA DE LAS MÁQUINAS 🛰 (2026-12-26, el usuario: «¿le añadirías algo para que sea más macarra, más cañero?… de una manera que
 * antes no hacías» y «sí, prepara la pelea de máquinas en rave»).
 *
 * El diálogo (orbita-dialogo.js) iba por encima de la música sin moverla, y en el pico, que es cuando más caña hay, las máquinas casi
 * se callaban. Aquí la conversación manda sobre la canción:
 *   1. LA BRONCA  · los compases que llevan al pico se interrumpen: un turno por compás, luego dos, luego cuatro, y la voz se rompe.
 *   2. LA SENTENCIA · el compás antes del pico para la nave entera (batería, bajo, motor) y la nodriza dice su palabra, sola y enorme.
 *   3. EL GOLPE   · entra el pico y EL BAJO TOCA ESA PALABRA: los mismos golpes, en los mismos sitios. Primero pelada, para que se
 *                   reconozca; después con el rodillo de semicorcheas por debajo.
 *   4. EL REMATE  · a mitad del último pico la otra le contesta con la suya encima de la música, y el bajo se cambia de bando.
 *
 * Cada canción tiene sus palabras, así que cada canción tiene su golpe. Solo en las recetas de órbita con `pelea: true`.
 * Sin estado, como el diálogo: canción y compás lo deciden todo, y el compositor (que escribe el bajo por adelantado), la batería y las
 * voces llegan a lo mismo sin hablarse, también en la radio por trozos. No suma instrumentos: órbita ya va justa de procesador.
 * Cuelga de OrbitaVacio (sin global nuevo).
 */
(function () {
  'use strict';

  const COMPASES_DE_LA_BRONCA = 8;
  const COMPASES_CON_LA_PALABRA_PELADA = 2;   // con cuatro, el golpe entraba 3 dB más flojo que sin pelea: dos bastan para reconocerla
  const COMPASES_MAXIMOS_DE_UN_PICO = 96;
  const COMPASES_PARA_BUSCAR_OTRO_PICO = 160;
  const FASES_DE_PICO = /^(peak|final|drop|chorus)$/;
  // Cómo se reparte media palabra en las ocho semicorcheas de medio compás. Todas cojean contra el bombo a negras: ahí está el empuje.
  const PIES = [[3, 3, 2], [2, 3, 3], [3, 2, 3], [1, 2, 3, 2], [3, 1, 2, 2], [2, 1, 3, 2]];

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));
  const esPico = (compas) => compas >= 0 && FASES_DE_PICO.test(String(window.getAutoComposerPhaseAtBar?.(compas)?.key || '').toLowerCase());
  const hayPelea = () => Boolean(window.isIngravidezOrbitaMode?.() && window.getActiveSongRecipe?.()?.pelea);

  function compasesHastaElPico(compas) {
    if (compas < 0 || esPico(compas)) return 0;
    for (let adelanto = 1; adelanto <= COMPASES_DE_LA_BRONCA; adelanto += 1) if (esPico(compas + adelanto)) return adelanto;
    return 0;
  }

  /** El compás que se para entero para que la nodriza hable. Lo leen la batería, el motor y el que calla las notas. */
  const enSentencia = (compas) => hayPelea() && compasesHastaElPico(compas) === 1;

  /** Dónde cae cada golpe de la palabra de esa máquina: dieciséis semicorcheas, dos pies distintos. La oye la voz y la toca el bajo. */
  function golpesDeLaPalabra(maquina, cancion = numeroDeCancion()) {
    const { dado, palabraDe } = window.OrbitaVacio.vocabulario;
    const primero = Math.floor(dado(cancion, maquina, 'pie') * PIES.length);
    const segundo = (primero + 1 + Math.floor(dado(cancion, maquina, 'pie-2') * (PIES.length - 1))) % PIES.length;
    const silabas = [0, 1, 2].flatMap((cual) => palabraDe(cancion, maquina, cual));
    let paso = 0;
    return [...PIES[primero], ...PIES[segundo]].map((largo, indice) => {
      const golpe = { paso, largo, silaba: silabas[indice % silabas.length] };
      paso += largo;
      return golpe;
    });
  }

  // El pico en el que cae ese compás: cuánto lleva, cuánto dura y si detrás viene otro.
  function picoDelCompas(compas) {
    let desde = compas;
    while (compas - desde < COMPASES_MAXIMOS_DE_UN_PICO && esPico(desde - 1)) desde -= 1;
    let hasta = compas + 1;
    while (hasta - desde < COMPASES_MAXIMOS_DE_UN_PICO && esPico(hasta)) hasta += 1;
    let esElUltimo = true;
    for (let otro = hasta + 1; esElUltimo && otro < hasta + COMPASES_PARA_BUSCAR_OTRO_PICO; otro += 1) {
      const fase = String(window.getAutoComposerPhaseAtBar?.(otro)?.key || '').toLowerCase();
      if (!fase || fase === 'outro' || fase === 'intro') break;   // detrás ya no queda canción
      if (esPico(otro)) esElUltimo = false;
    }
    // La mitad, a frase de cuatro: la respuesta no puede caer en medio de una frase.
    const mitad = Math.max(4, Math.round((hasta - desde) / 8) * 4);
    return { dentro: compas - desde, compasDelRemate: esElUltimo && mitad < hasta - desde ? mitad : Infinity };
  }

  const laQueAmenaza = (pareja) => (pareja.includes('nodriza') ? 'nodriza' : pareja[0]);

  function duenaDelGolpe(compas) {
    const pareja = window.OrbitaVacio.paisajeDeLaCara?.()?.pareja || ['nodriza', 'sonda'];
    const amenaza = laQueAmenaza(pareja);
    const { dentro, compasDelRemate } = picoDelCompas(compas);
    const contestada = dentro >= compasDelRemate;
    return { maquina: contestada ? pareja.find((otra) => otra !== amenaza) : amenaza, otra: contestada ? amenaza : pareja.find((una) => una !== amenaza),
      desdeSuEntrada: contestada ? dentro - compasDelRemate : dentro, esElRemate: dentro === compasDelRemate };
  }

  /** El compás de bajo del pico: [{ paso, largo, salto, fuerza }]; null si aquí no hay pelea. Lo pide bajo-de-clip.js. */
  function bajoDeLaPalabra(compas) {
    if (!hayPelea() || !esPico(compas)) return null;
    const { maquina, desdeSuEntrada } = duenaDelGolpe(compas);
    const golpes = golpesDeLaPalabra(maquina);
    // La entonación de la voz, en el bajo: la sílaba aguda salta a la octava. El primer golpe siempre es la raíz.
    const notas = golpes.map(({ paso, largo, silaba }, indice) => ({ paso, largo, salto: indice > 0 && silaba.alto > 0.12 ? 12 : 0, fuerza: indice === 0 ? 106 : 98 }));
    if (desdeSuEntrada < COMPASES_CON_LA_PALABRA_PELADA) return notas;
    // El rodillo entra por debajo, muy flojo y en la raíz: la 303 vuelve a correr, pero la palabra se sigue leyendo encima.
    const ocupados = new Set(golpes.map(({ paso }) => paso));
    const rodillo = Array.from({ length: 16 }, (_, paso) => paso).filter((paso) => !ocupados.has(paso) && paso % 4 !== 0);
    const cortadas = notas.map((nota) => ({ ...nota, largo: 1 }));
    // Los dos golpes más largos no se cortan: son el arrastre de la 303.
    [...golpes.keys()].sort((a, b) => golpes[b].largo - golpes[a].largo).slice(0, 2).forEach((cual) => { cortadas[cual].largo = 2; });
    const pisados = new Set(cortadas.filter(({ largo }) => largo > 1).map(({ paso }) => paso + 1));
    return cortadas.concat(rodillo.filter((paso) => !pisados.has(paso)).map((paso) => ({ paso, largo: 1, salto: 0, fuerza: 50 }))).sort((a, b) => a.paso - b.paso);
  }

  // Un turno que dice la palabra clavada a la rejilla: es lo que el bajo va a tocar, y tiene que oírse igual.
  const palabraClavada = (quien, otra, rotura, volumen, compas) => ({ quien, otra, acto: 'sentencia', golpes: golpesDeLaPalabra(quien), paso: 0, escena: `pelea-${compas}`, turno: 0, tope: 2, rotura, volumen });

  /** Los turnos de la pelea en ese compás; null = que siga el diálogo de siempre. */
  function turnosDeLaPelea(compas, pareja) {
    if (!hayPelea()) return null;
    const amenaza = laQueAmenaza(pareja);
    const otra = pareja.find((una) => una !== amenaza);
    if (esPico(compas)) {
      const golpe = duenaDelGolpe(compas);
      // En el primer compás de cada bando la máquina dice su palabra a la vez que el bajo: así se oye que son la misma cosa.
      return golpe.desdeSuEntrada === 0 ? [palabraClavada(golpe.maquina, golpe.otra, 0.8, golpe.esElRemate ? 1.6 : 1.3, compas)] : null;
    }
    const faltan = compasesHastaElPico(compas);
    if (!faltan) return null;
    if (faltan === 1) return [palabraClavada(amenaza, otra, 1, 3, compas)];
    if (window.OrbitaVacio.enApagon?.(compas)) return null;   // a oscuras no se grita: el silencio antes de la sentencia ya amenaza
    const calor = 1 - (faltan - 1) / COMPASES_DE_LA_BRONCA;   // 0,1 al empezar la bronca, 0,9 justo antes de la sentencia
    const cuantos = faltan > 5 ? 1 : (faltan > 3 ? 2 : 4);
    const tope = { 1: 1.3, 2: 0.75, 4: 0.36 }[cuantos];   // más largo que su hueco: hablan una encima de la otra
    return Array.from({ length: cuantos }, (_, turno) => {
      const quien = (turno + (cuantos === 1 ? faltan : 0)) % 2 === 0 ? amenaza : otra;
      return { quien, otra: quien === amenaza ? otra : amenaza, acto: cuantos === 4 ? 'corta' : (turno + faltan) % 3 === 0 ? 'alarma' : 'insiste',
        paso: turno * (16 / cuantos), escena: `bronca-${compas - (COMPASES_DE_LA_BRONCA - faltan)}`, turno, tope, rotura: 0.2 + 0.7 * calor, volumen: 1 + 0.25 * calor };
    });
  }

  // LA VOZ ROTA: una saturación por máquina, montada la primera vez que grita. La garganta va DETRÁS (canal.entrada son los formantes
  // de la nodriza): se distorsiona la cuerda vocal y se sigue entendiendo la vocal. Sin sobremuestreo: aquí la suciedad es lo que se busca.
  const CURVA_ROTA = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; return Math.tanh(x * 4 + 0.35) - Math.tanh(0.35); });
  function gargantaRota(ctx, canal, salida, rotura, cuando) {
    if (!canal.rota) {
      const empuje = ctx.createGain();
      const rota = ctx.createWaveShaper();
      rota.curve = CURVA_ROTA;
      const vuelta = ctx.createGain();
      vuelta.gain.value = 0.32;
      // El pecho: por debajo de 350 Hz los formantes no dejan pasar nada, y sin eso la sentencia es un megáfono y no un monstruo.
      const pecho = ctx.createBiquadFilter();
      pecho.type = 'lowpass'; pecho.frequency.value = 350;
      const sinContinua = ctx.createBiquadFilter();   // la saturación es asimétrica: sin esto el pecho empuja el altavoz sin sonar
      sinContinua.type = 'highpass'; sinContinua.frequency.value = 60;
      const nivelDelPecho = ctx.createGain();
      nivelDelPecho.gain.value = 0;
      empuje.connect(rota); rota.connect(vuelta); vuelta.connect(canal.entrada);
      vuelta.connect(pecho); pecho.connect(sinContinua); sinContinua.connect(nivelDelPecho); nivelDelPecho.connect(salida);
      canal.rota = { empuje, nivelDelPecho };
    }
    canal.rota.empuje.gain.setValueAtTime(1 + 3 * rotura, cuando);
    canal.rota.nivelDelPecho.gain.setValueAtTime(rotura >= 1 ? 0.14 : 0, cuando);   // solo en la sentencia, que es cuando el bajo calla
    return canal.rota.empuje;
  }

  if (window.OrbitaVacio) Object.assign(window.OrbitaVacio, { enSentencia, bajoDeLaPalabra, turnosDeLaPelea, gargantaRota, golpesDeLaPalabra });
})();
