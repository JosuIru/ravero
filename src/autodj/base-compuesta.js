/**
 * BASE COMPUESTA — cada canción de club se fabrica su suelo: percusión, siseo, cola del bombo, bombo y bajo. (2026-12-27)
 * ================================================================================================
 * El usuario: «en techno compone con mucha variedad, pero la base es como siempre la misma». Medido en 10 canciones de
 * techno y 10 de hard techno: la percusión de fondo (electronic-percussion.js) era UN dibujo y UN timbre para todo el
 * género —siseo a semicorcheas y aro en los pasos 7 y 15—, el rumble UN eco de corchea con UN color, y el bombo cuatro
 * ajustes. Lo de arriba cambiaba; lo que se oye siempre, no. Las bases por canción (bases-por-cancion.js) eligen el KIT
 * entre tres o cuatro escritas a mano: con una tabla corta se vuelve a reconocer. Aquí, como en plan-armonico.js, son
 * reglas: cada canción compone lo suyo dentro del idioma de su cara y lo mantiene hasta el final (el bucle que no se
 * mueve ES el género; lo que tiene que cambiar es de una canción a otra).
 *
 * El bombo a negras no se toca: es el género y lo piden las cartas. Lo que cambia es todo lo que lo rodea.
 *
 *   window.BaseCompuesta.suelo(genero)      → { nombre, cama, … } | null: quién ocupa el hueco entre bombos (lo leen todos)
 *   window.BaseCompuesta.percusion(genero)  → { siseo, bucle, respuesta } | null   (electronic-percussion.js)
 *   window.BaseCompuesta.rumble(genero)     → { semicorcheas, realimentacion, nivel, suciedad, tonoHz } | null (kick-rumble.js)
 *   window.BaseCompuesta.bombo(genero)      → multiplicadores del carácter | null  (kick-character.js)
 *   window.BaseCompuesta.piezas(genero)     → { hihat, clap, snare… : { tono, cola } } | null (real-drum-samples.js)
 *   window.BaseCompuesta.kitDeSintesis(pieza, preset) → el preset con la mano de la canción | null (trigger-hat/snare/clap)
 *   window.BaseCompuesta.timbreDelBajo(ajuste) → el bajo medio con la mano de la canción (get-config.js)
 *   window.BaseCompuesta.bajo(subgenero)    → figura { groove, build, pico, movimiento, duracion } | null (techno-por-cara.js)
 * Fijo dentro de la canción: se siembra con género, cara y número de canción.
 */
(function () {
  'use strict';

  // Lo que cada cara pone encima del bombo. `voces`: de qué está hecha su percusión. `golpes`: cuántos por compás lleva
  // el bucle. `siseos`: cómo rueda el ruido agudo. `nivel`: cuánto se asoma. Las duras llevan metal y parche; las
  // hondas, madera y aro; hard-groove vive de la conga y el timbal (carta: «percusión sincopada que lleva el groove»).
  const CARAS = {
    'techno|hipnotico':       { voces: ['madera', 'timbal', 'clic', 'aro'], golpes: [3, 5], siseos: ['rueda', 'cruzado', 'galope'], nivel: 0.9 },
    'techno|peaktime':        { voces: ['timbal', 'metal', 'aro', 'chapa'], golpes: [4, 6], siseos: ['rueda', 'galope', 'contratiempo'], nivel: 1 },
    'techno|deep-dub':        { voces: ['aro', 'madera', 'conga'], golpes: [2, 3], siseos: ['contratiempo', 'cruzado', 'pares'], nivel: 0.75 },
    'techno|industrial-push': { voces: ['metal', 'chapa', 'timbal'], golpes: [4, 7], siseos: ['rueda', 'pares', 'galope'], nivel: 1.05 },
    'techno|warehouse':       { voces: ['metal', 'aro', 'timbal', 'clic'], golpes: [2, 5], siseos: ['contratiempo', 'pares', 'cruzado'], nivel: 1 },
    'techno|melodica':        { voces: ['conga', 'madera', 'aro'], golpes: [3, 5], siseos: ['rueda', 'contratiempo', 'cruzado'], nivel: 0.8 },
    'techno|bunker':          { voces: ['timbal', 'metal', 'chapa', 'clic'], golpes: [3, 6], siseos: ['rueda', 'galope', 'pares'], nivel: 1.05 },
    'hardtechno|hard-groove': { voces: ['conga', 'timbal', 'aro'], golpes: [6, 8], impares: 3, siseos: ['rueda', 'galope'], nivel: 1.25 },
    'hardtechno|schranz':     { voces: ['metal', 'timbal', 'chapa'], golpes: [5, 8], siseos: ['rueda'], nivel: 1.1 },
    'hardtechno|hipnotico':   { voces: ['timbal', 'clic', 'aro'], golpes: [2, 4], siseos: ['cruzado', 'contratiempo'], nivel: 0.95 },
    hardtechno:               { voces: ['metal', 'chapa', 'timbal', 'aro'], golpes: [3, 6], siseos: ['rueda', 'galope', 'pares', 'contratiempo'], nivel: 1.05 },
    industrial:               { voces: ['metal', 'chapa', 'timbal'], golpes: [3, 6], siseos: ['pares', 'cruzado', 'contratiempo'], nivel: 0.95 },
    minimal:                  { voces: ['clic', 'madera', 'aro'], golpes: [2, 5], siseos: ['contratiempo', 'cruzado'], nivel: 0.8 },
    'minimal|clicky':         { voces: ['clic', 'aro', 'madera'], golpes: [5, 8], siseos: ['contratiempo', 'cruzado'], nivel: 0.8 },
    'minimal|clicks':         { voces: ['clic', 'aro', 'madera'], golpes: [4, 7], siseos: ['contratiempo', 'cruzado'], nivel: 0.8 },
    acid:                     { voces: ['aro', 'timbal', 'conga', 'madera'], golpes: [2, 5], siseos: ['contratiempo', 'pares', 'cruzado'], nivel: 0.8 },
    techhouse:                { voces: ['conga', 'madera', 'aro'], golpes: [4, 6], siseos: ['rueda', 'galope'], nivel: 0.95 },
    psytrance:                { voces: ['aro', 'timbal', 'madera', 'metal'], golpes: [2, 5], siseos: ['rueda'], nivel: 0.8 },
    trance:                   { voces: ['madera', 'aro', 'conga', 'metal'], golpes: [2, 4], siseos: ['rueda'], nivel: 0.7 },
    goa:                      { voces: ['aro', 'conga', 'timbal'], golpes: [2, 5], siseos: ['rueda'], nivel: 0.8 },
    // Gabber: las seis canciones medidas llevaban la misma batería, bombo a negras y charles a contratiempo. Eso es el género
    // y se queda; lo que cambia de una a otra es la chapa y el parche que van entre bombos, como en el 909 de verdad.
    gabber:                   { voces: ['chapa', 'metal', 'timbal', 'aro'], golpes: [3, 6], siseos: ['pares', 'galope'], nivel: 1 },
    'gabber|doom':            { voces: ['timbal', 'metal'], golpes: [1, 3], siseos: ['contratiempo'], nivel: 0.9 },
    'gabber|uptempo':         { voces: ['chapa', 'metal', 'aro'], golpes: [2, 4], siseos: ['contratiempo'], nivel: 1 },
    hardcore:                 { voces: ['chapa', 'timbal', 'conga', 'aro'], golpes: [3, 6], siseos: ['pares', 'galope'], nivel: 0.9 },
  };
  // La cara que no es de cuatro en el suelo (braindance trocea su break) se queda con lo suyo.
  const CARAS_FUERA = new Set(['acid|braindance']);

  // Altura y cola de cada voz: el margen entero de un aparato, no un preset. Dos canciones con timbal no llevan el mismo.
  const TIMBRES = {
    aro:    { hz: [1200, 2300], cola: [0.03, 0.06], salto: [0.72, 0.9] },
    timbal: { hz: [95, 230], cola: [0.12, 0.24], salto: [0.62, 0.8] },
    conga:  { hz: [230, 420], cola: [0.09, 0.17], salto: [0.66, 0.8] },
    madera: { hz: [620, 1500], cola: [0.025, 0.055], salto: [0.7, 0.86] },
    metal:  { hz: [340, 980], cola: [0.05, 0.16], salto: [0.75, 0.94] },
    chapa:  { hz: [1400, 3600], cola: [0.05, 0.12], salto: [0.6, 0.85] },
    clic:   { hz: [2400, 6500], cola: [0.014, 0.035], salto: [0.6, 0.9] },
  };

  const estadoVivo = () => window.state || {};
  const entre = (tirar, [minimo, maximo]) => minimo + (maximo - minimo) * tirar();
  const unoDe = (tirar, lista) => lista[Math.floor(tirar() * lista.length)];
  const enElPulso = (paso) => paso % 4 === 0;

  function quienSuena(genero) {
    const estado = estadoVivo();
    const receta = estado.autoComposerSongRecipe || {};
    const nombre = String(genero || estado.autoComposerGenre || '').toLowerCase();
    // La receta de otro género (mezclas, el compás de cambio) no es cara de este.
    const cara = String(receta.genre || '').toLowerCase() === nombre ? String(receta.name || '').toLowerCase() : '';
    return { genero: nombre, cara, cancion: Math.abs(Number(estado.autoComposerSongCounter)) || 0 };
  }

  const CON_RUMBLE = /^(techno|hardtechno|industrial|minimal)$/;

  // Cada cosa se compone una vez por canción y se guarda la última: esto lo preguntan en cada semicorchea.
  const guardado = {};
  function unaVezPorCancion(que, genero, componer) {
    if (!window.Semillas) return null;
    const { genero: nombre, cara, cancion } = quienSuena(genero);
    const llave = `${nombre}|${cara}|${cancion}`;
    const previo = guardado[que];
    if (previo && previo.llave === llave) return previo.valor;
    const valor = componer(window.Semillas.azar(`${nombre}|${cara}`, cancion, `base-compuesta:${que}`), nombre, cara);
    guardado[que] = { llave, valor };
    return valor;
  }

  // ── LA PERCUSIÓN ────────────────────────────────────────────────────────────────────────────────────────────────
  // Un ritmo de bucle: huecos de 2 a 6 semicorcheas que suman el compás. Lo que lo hace bailar es no caer con el bombo:
  // se admite un golpe en el pulso como mucho, y que los huecos no sean todos iguales (iguales = otro charles).
  function ritmoDelBucle(tirar, cuantos, imparesMinimos = 0) {
    let mejor = null;
    for (let intento = 0; intento < 40; intento += 1) {
      const pasos = [];
      let paso = 1 + Math.floor(tirar() * 3);
      while (paso < 16) { pasos.push(paso); paso += unoDe(tirar, cuantos > 5 ? [1, 2, 2, 3, 3] : [2, 3, 3, 4, 5, 6]); }
      const sobre = pasos.filter(enElPulso).length;
      const huecos = new Set(pasos.slice(1).map((valor, indice) => valor - pasos[indice])).size;
      const pena = Math.abs(pasos.length - cuantos) + Math.max(0, sobre - 1) * 2 + (huecos < 2 && pasos.length > 2 ? 2 : 0)
        + Math.max(0, imparesMinimos - pasos.filter((valor) => valor % 2 === 1).length) * 2;
      if (!mejor || pena < mejor.pena) mejor = { pasos, pena };
      if (pena === 0) break;
    }
    return mejor.pasos;
  }
  // Cuatro compases: la frase, la frase, la frase con un golpe movido, y la frase que cierra empujando al uno.
  function fraseDeCuatro(tirar, pasos) {
    const movido = pasos.slice();
    const cual = Math.floor(tirar() * movido.length);
    const destino = Math.max(1, Math.min(15, movido[cual] + (tirar() < 0.5 ? -1 : 1)));
    if (!movido.includes(destino) && !enElPulso(destino)) movido[cual] = destino;
    const cierre = pasos.filter((paso) => paso < 12).concat(unoDe(tirar, [[13, 15], [14, 15], [13, 14, 15], [11, 14], [15]]));
    return [pasos, tirar() < 0.5 ? pasos : movido, pasos, [...new Set(cierre)]].map((compas) => new Set(compas));
  }
  function vozConSuTimbre(tirar, nombre) {
    const margen = TIMBRES[nombre];
    const hz = entre(tirar, margen.hz);
    return { voz: nombre, alta: hz, baja: hz * entre(tirar, margen.salto), cola: entre(tirar, margen.cola) };
  }
  // El siseo: qué semicorcheas suenan y cuáles pesan. Ninguna en el pulso, que es del bombo.
  const SISEOS = {
    rueda:        (tirar) => { const pesa = unoDe(tirar, [2, 2, 3, 1]); return Array.from({ length: 16 }, (_nada, paso) => (enElPulso(paso) ? 0 : (paso % 4 === pesa ? 1 : 0.55))); },
    galope:       () => Array.from({ length: 16 }, (_nada, paso) => [0, 0, 1, 0.65][paso % 4]),
    pares:        (tirar) => { const primero = tirar() < 0.5 ? [0, 0.7, 1, 0] : [0, 0.6, 0, 1]; return Array.from({ length: 16 }, (_nada, paso) => primero[paso % 4]); },
    contratiempo: () => Array.from({ length: 16 }, (_nada, paso) => (paso % 4 === 2 ? 1 : 0)),
    cruzado:      (tirar) => { const entrada = 1 + Math.floor(tirar() * 3); return Array.from({ length: 16 }, (_nada, paso) => (!enElPulso(paso) && (paso + entrada) % 3 === 0 ? 1 : (paso % 4 === 2 ? 0.6 : 0))); },
  };

  function percusion(genero) {
    return unaVezPorCancion('percusion', genero, (tirar, nombre, cara) => {
      if (CARAS_FUERA.has(`${nombre}|${cara}`)) return null;
      const ficha = CARAS[`${nombre}|${cara}`] || CARAS[nombre];
      if (!ficha) return null;
      const [minimo, maximo] = ficha.golpes;
      const primera = unoDe(tirar, ficha.voces);
      const segunda = unoDe(tirar, ficha.voces.filter((voz) => voz !== primera));
      const bucle = ritmoDelBucle(tirar, minimo + Math.floor(tirar() * (maximo - minimo + 1)), ficha.impares);
      const respuesta = ritmoDelBucle(tirar, 1 + Math.floor(tirar() * 2)).filter((paso) => !bucle.includes(paso));
      const siseo = SISEOS[unoDe(tirar, ficha.siseos)](tirar);
      const golpesDelSiseo = siseo.filter(Boolean).length;
      return {
        nivel: ficha.nivel,
        siseo: {
          pesos: siseo,
          pasoAlto: entre(tirar, [3600, 6800]),
          // La pared (electronic-percussion.js) es lo que empuja: con menos golpes, cada uno dura más y pega algo más.
          cola: entre(tirar, [0.05, 0.085]) * Math.min(1.7, Math.sqrt(12 / golpesDelSiseo)),
          nivel: Math.min(1.3, Math.pow(12 / golpesDelSiseo, 0.25)),
        },
        bucle: { ...vozConSuTimbre(tirar, primera), compases: fraseDeCuatro(tirar, bucle), dibujoDeAlturas: Array.from({ length: 5 + Math.floor(tirar() * 4) }, () => tirar() < 0.42) },
        // La segunda voz contesta uno de cada dos compases, y solo donde la canción empuja.
        respuesta: { ...vozConSuTimbre(tirar, segunda), pasos: new Set(respuesta), enCompas: tirar() < 0.5 ? 1 : 3, cada: tirar() < 0.5 ? 2 : 4 },
      };
    });
  }

  // ── EL TIPO DE SUELO ────────────────────────────────────────────────────────────────────────────────────────────
  // Cambiar dibujos no bastaba: medido en la mezcla (golpe medio de una negra, 30-150 Hz), el grave de las canciones de
  // techno se parecía a 3 dB de media, porque todas llenaban el hueco entre bombos con el mismo zumbido. Lo que distingue
  // un techno de otro es QUIÉN ocupa ese hueco. Cuatro maneras, y bombo, cola, bajo y cama se ponen de acuerdo:
  //   seco    nadie: bombo corto y silencio detrás; el bajo pica en el hueco. Pega más y respira.
  //   rueda   la cola del bombo: retumbo largo y seguido; el bajo casi no toca.
  //   galope  el bajo: semicorcheas pegadas al bombo, cola corta debajo.
  //   cojo    el eco a tres semicorcheas: el retumbo cae a contrapié y el bajo va con él.
  const SUELOS = {
    seco:   { redondo: [0, 0.25], rumble: [0.05, 0.25], ecos: [2], cama: 0.35 },
    rueda:  { redondo: [0.45, 1], rumble: [1.15, 1.5], ecos: [1, 1.5, 2], cama: 1.1 },
    galope: { redondo: [0.05, 0.45], rumble: [0.3, 0.55], ecos: [2], cama: 0.6 },
    cojo:   { redondo: [0.2, 0.65], rumble: [1.05, 1.4], ecos: [3], cama: 0.8 },
  };
  // Los que admite cada cara (cartas: búnker e industrial-hard piden retumbo; mainstage, «bombo seco sin cola»).
  const SUELOS_DE_LA_CARA = {
    'techno|peaktime': ['seco', 'galope', 'cojo'], 'techno|bunker': ['rueda', 'galope', 'cojo'], 'techno|deep-dub': ['rueda', 'cojo'],
    'techno|melodica': ['seco', 'galope', 'cojo'], 'hardtechno|mainstage': ['seco', 'galope'], 'hardtechno|industrial-hard': ['rueda', 'cojo'],
    'hardtechno|schranz': ['seco', 'galope', 'rueda'], 'industrial|warehouse-dark': ['rueda', 'cojo'],
  };
  function suelo(genero) {
    return unaVezPorCancion('suelo', genero, (_tirar, nombre, cara) => {
      if (!CON_RUMBLE.test(nombre)) return null;
      // Por bolsa y para TODO el género, no por cara: así dos canciones seguidas no pisan el mismo suelo.
      const { cancion } = quienSuena(nombre);
      const nombres = Object.keys(SUELOS);
      const tirarDeLaVuelta = window.Semillas.azar(nombre, Math.floor(cancion / nombres.length), 'base-compuesta:bolsa-de-suelos');
      const bolsa = nombres.map((clave) => [tirarDeLaVuelta(), clave]).sort((uno, otro) => uno[0] - otro[0]).map((par) => par[1]);
      const admitidos = SUELOS_DE_LA_CARA[`${nombre}|${cara}`] || nombres;
      for (let salto = 0; salto < bolsa.length; salto += 1) {
        const elegido = bolsa[(cancion + salto) % bolsa.length];
        if (admitidos.includes(elegido)) return { nombre: elegido, ...SUELOS[elegido] };
      }
      return null;
    });
  }

  // ── LA COLA DEL BOMBO ───────────────────────────────────────────────────────────────────────────────────────────
  // El rumble era un eco de corchea para todos. La distancia del eco es lo que decide si el suelo rueda recto (2), va
  // cojo contra el bombo (3) o vibra (1); el resto, cuánto dura, cómo raspa y lo oscuro que es.
  function rumble(genero) {
    return unaVezPorCancion('rumble', genero, (tirar, nombre) => {
      const piso = suelo(nombre);
      return piso && {
        semicorcheas: unoDe(tirar, piso.ecos),
        realimentacion: entre(tirar, piso.nombre === 'rueda' ? [0.6, 0.7] : [0.45, 0.6]),
        nivel: entre(tirar, piso.rumble),
        suciedad: entre(tirar, [-0.12, 0.14]),
        tonoHz: entre(tirar, [140, 290]),
      };
    });
  }

  // ── EL BOMBO ────────────────────────────────────────────────────────────────────────────────────────────────────
  // Cuatro ajustes en rueda se aprenden en una tarde. Ahora es un punto cualquiera entre el corto con clic y el largo
  // redondo (la cola y el clic van al revés: juntos embarran) con su suciedad aparte. La cola no pasa de 1,25: en techno
  // una cola larga hundió la pegada (nota de MATIZ_DEL_BOMBO_DE_LA_CARA).
  const CON_BOMBO_PROPIO = /^(techno|hardtechno|industrial|minimal|acid|techhouse)$/;
  function bombo(genero) {
    return unaVezPorCancion('bombo', genero, (tirar, nombre) => {
      if (!CON_BOMBO_PROPIO.test(nombre)) return null;
      const piso = suelo(nombre);
      const redondo = piso ? entre(tirar, piso.redondo) : tirar();
      const suciedad = entre(tirar, [0.8, 1.35]);
      return {
        dist: suciedad, drive: suciedad,
        decayMul: 0.62 + 0.63 * redondo, decaySec: 0.65 + 0.6 * redondo,
        subMul: 0.92 + 0.26 * redondo, clickMul: 1.4 - 0.65 * redondo,
        startFreqMul: entre(tirar, [0.88, 1.12]), freqHz: entre(tirar, [0.93, 1.06]),
      };
    });
  }

  // ── LAS PIEZAS DEL KIT ──────────────────────────────────────────────────────────────────────────────────────────
  // Con el dibujo ya distinto, el charles y la palmada seguían siendo las mismas tres o cuatro muestras al mismo tono y
  // con la misma cola (12-27). Es lo primero que se toca en una caja de ritmos de verdad: el mando de afinar y el de
  // apagar. `tono` en semitonos; `cola` en segundos hasta apagarse (null = la muestra entera).
  const CON_KIT_PROPIO = /^(techno|hardtechno|industrial|minimal|acid|techhouse|trance|psytrance|gabber|hardcore)$/;
  function piezas(genero) {
    return unaVezPorCancion('piezas', genero, (tirar, nombre) => {
      if (!CON_KIT_PROPIO.test(nombre)) return null;
      const tonoDelCharles = entre(tirar, [-4.5, 4]);
      return {
        hihat: { tono: tonoDelCharles, cola: tirar() < 0.3 ? null : entre(tirar, [0.035, 0.14]) },
        'hihat-open': { tono: tonoDelCharles, cola: tirar() < 0.35 ? null : entre(tirar, [0.12, 0.34]) },   // los dos platos son el mismo par
        clap: { tono: entre(tirar, [-3.5, 3.5]), cola: tirar() < 0.4 ? null : entre(tirar, [0.09, 0.26]) },
        snare: { tono: entre(tirar, [-3, 3]), cola: tirar() < 0.4 ? null : entre(tirar, [0.1, 0.28]) },
        ride: { tono: entre(tirar, [-3, 2]), cola: null },
      };
    });
  }
  /**
   * Lo mismo para la batería SINTETIZADA (hard techno, industrial, gabber…). En directo, en el ordenador, la toca el
   * worklet, y a él solo le llegaba la apertura del charles: «cadenas», «metálico» o «ruido» se elegían y no sonaban, así
   * que todas las canciones llevaban el mismo charles y la misma palmada (12-27). Junta el preset del kit con la mano de
   * la canción: `pitch` en semitonos y `decay` 0-1 como los presets, y para el worklet `escalaDeCola` y `metal` 0-1.
   */
  function kitDeSintesis(pieza, preset) {
    const propias = piezas(estadoVivo().autoComposerGenre);
    if (!propias || !propias[pieza]) return null;
    const mano = propias[pieza];
    const deBase = preset || {};
    const pitch = Math.max(-7, Math.min(9, (Number(deBase.pitch) || 0) + mano.tono));
    const largo = { hihat: 0.14, clap: 0.26, snare: 0.28 }[pieza] || 0.2;
    const decay = Math.max(0.02, Math.min(1, (Number.isFinite(Number(deBase.decay)) ? Number(deBase.decay) : 0.3) * (mano.cola ? 0.55 + 0.9 * (mano.cola / largo) : 1)));
    return { ...deBase, pitch, decay, escalaDeCola: Math.max(0.5, Math.min(2.6, decay / ({ hihat: 0.13, clap: 0.33 }[pieza] || 0.3))), metal: Math.max(0, Math.min(1, (Number(deBase.drive) || 0) * 2)) };
  }
  /** Apaga el golpe donde dice la canción. `entrada`: lo que tarda el fundido de entrada; antes no se puede tocar. */
  function apagarElGolpe(parametroDeGanancia, nivel, arranque, cola, entrada) {
    if (!cola) return;
    const aguanta = arranque + Math.max(entrada + 0.001, cola * 0.25);
    parametroDeGanancia.setValueAtTime(nivel, aguanta);
    parametroDeGanancia.setTargetAtTime(0, aguanta, cola * 0.2);
  }

  // ── EL TIMBRE DEL BAJO MEDIO ────────────────────────────────────────────────────────────────────────────────────
  // Es la capa que dice «este bajo» (el sub es un seno): tres ajustes por cara. La canción parte del de su cara y mueve
  // lo que mueve una mano en el sinte —filtro, resonancia, cuánto muerde, lo corto que es— sin salirse de su carácter.
  function timbreDelBajo(ajuste) {
    if (String(estadoVivo().autoComposerGenre || '').toLowerCase() !== 'techno') return ajuste;
    const mano = unaVezPorCancion('timbre-del-bajo', 'techno', (tirar) => ({
      filtro: Math.pow(2, entre(tirar, [-0.55, 0.75])), resonancia: entre(tirar, [0.8, 1.9]), suciedad: entre(tirar, [-0.05, 0.16]),
      cola: entre(tirar, [0.6, 1.5]), barrido: entre(tirar, [0.6, 1.7]), desafinado: entre(tirar, [-3, 7]),
    }));
    if (!mano) return ajuste;
    const barridoDeSiempre = ajuste.filterEnv || {};
    return {
      ...ajuste,
      filter: Math.max(320, Math.min(1500, ajuste.filter * mano.filtro)), q: Math.min(3.2, ajuste.q * mano.resonancia),
      drive: Math.max(0, Math.min(0.5, ajuste.drive + mano.suciedad)), decay: ajuste.decay * mano.cola,
      detune: Math.max(0, ajuste.detune + mano.desafinado),
      filterEnv: { ...barridoDeSiempre, amt: (barridoDeSiempre.amt || 1) * mano.barrido, decay: (barridoDeSiempre.decay || 0.15) * mano.cola },
    };
  }

  // ── EL BAJO DE TECHNO ───────────────────────────────────────────────────────────────────────────────────────────
  // La figura sale del tipo de suelo, dicha en células de un tiempo (0 = con el bombo): seco pica, galope rueda, cojo va a
  // contrapié y en rueda el bajo deja sitio a la cola. La cara dice a dónde salta desde la raíz (sin segundas ni séptimas:
  // rozaban con los acordes, medido en techno-por-cara.js) y cuánto se queda en ella.
  const RODANTE = [1, 2, 3];
  const FIGURAS = {
    seco:   { groove: [[2], [3], [2], [2, 3]], build: [[2, 3], [2], [1, 3]], pico: [[2, 3], [1, 2]], largo: [1, 1, 2] },
    galope: { groove: [[2, 3], RODANTE, [1, 3], [1, 2]], build: [RODANTE, [2, 3]], pico: [RODANTE], largo: [1] },
    rueda:  { groove: null, build: [[2], [3]], pico: [[2, 3], [2]], largo: [3, 6] },
    cojo:   { groove: null, build: [[2, 3], [3], [1]], pico: [[2, 3], RODANTE], largo: [2, 3] },
  };
  const BAJOS = {
    'tk-hipnotico': { saltos: [12], fijo: 0.8 },
    'tk-peaktime':  { saltos: [12, 12, 7], fijo: 0.62 },
    'tk-push':      { saltos: [7, 12], fijo: 0.72 },
    'tk-bunker':    { saltos: [12], fijo: 0.78 },
    'tk-melodica':  { saltos: [12, 7, 12, 5], fijo: 0.45 },
  };
  const ordenDeCelulas = (tirar) => unoDe(tirar, ['AAAB', 'AABA', 'ABAB', 'ABAA', 'AABB', 'ABBA']);
  function compasDeCelulas(tirar, manojo) {
    const primera = unoDe(tirar, manojo);
    const otras = manojo.filter((celula) => celula.join() !== primera.join());
    const segunda = otras.length ? unoDe(tirar, otras) : primera;
    return [...ordenDeCelulas(tirar)].flatMap((letra, tiempo) => (letra === 'A' ? primera : segunda).map((paso) => tiempo * 4 + paso));
  }
  function bajo(subgenero) {
    const manera = BAJOS[String(subgenero || '').toLowerCase()];
    if (!manera) return null;   // warehouse y deep-dub: la nave y el pedal quieto son su seña, los escribe su cara
    return unaVezPorCancion('bajo', 'techno', (tirar) => {
      const piso = suelo('techno');
      if (!piso) return null;
      const figura = FIGURAS[piso.nombre];
      // Búnker es «sub en semicorcheas pegado al bombo» (carta): en su retumbo el bajo va a pares, no desaparece.
      const grooveSuelto = subgenero === 'tk-bunker' ? [[2, 3], [3]] : null;
      const groove = figura.groove || grooveSuelto ? compasDeCelulas(tirar, figura.groove || grooveSuelto) : ritmoDelBucle(tirar, piso.nombre === 'rueda' ? 2 : 4);
      const largoDelMovimiento = unoDe(tirar, [3, 4, 4, 5, 7, 8]);   // 3, 5 y 7 no casan con el compás: el acento va girando
      const movimiento = Array.from({ length: largoDelMovimiento }, (_nada, indice) => (indice === 0 || tirar() < manera.fijo ? 0 : unoDe(tirar, manera.saltos)));
      return {
        groove, build: compasDeCelulas(tirar, figura.build), pico: compasDeCelulas(tirar, figura.pico),
        movimiento, duracion: { groove: unoDe(tirar, figura.largo), build: 1 },
      };
    });
  }

  // ── EL CHARLES DE TRANCE ────────────────────────────────────────────────────────────────────────────────────────
  // Su esqueleto no se mueve DENTRO de la canción (run-bar: el empuje es la repetición exacta), y así sigue. Pero era el
  // mismo en las seis canciones medidas. Cada una elige cómo rellena el tiempo; el contratiempo, su seña, está en todas.
  const TIEMPOS_DE_CHARLES = [[0, 1, 1, 1], [0, 0, 1, 1], [0, 1, 1, 0], [0, 0, 1, 0], [1, 0, 1, 0], [1, 0, 1, 1]];
  function charlesDeTrance(patron, genero) {
    if (genero !== 'trance' || !patron || !Array.isArray(patron.hihat)) return patron;
    // Solo el relleno corrido de siempre: la intro a contratiempo y el build a semicorcheas cuentan la canción.
    if (patron.hihat.map((golpe) => (golpe ? 'X' : '.')).join('') !== '.XXX.XXX.XXX.XXX') return patron;
    const tiempo = unaVezPorCancion('charles-de-trance', genero, (tirar, _nombre, cara) => (cara === 'tech-trance' ? TIEMPOS_DE_CHARLES[0] : unoDe(tirar, TIEMPOS_DE_CHARLES)));
    return tiempo ? { ...patron, hihat: patron.hihat.map((_golpe, paso) => tiempo[paso % 4]) } : patron;
  }

  window.BaseCompuesta = { percusion, rumble, bombo, bajo, suelo, piezas, kitDeSintesis, apagarElGolpe, timbreDelBajo, charlesDeTrance };
})();
