/**
 * EL IDIOMA DE ASIA 🏯 · lo que el género virtual asia (sobre world) toca que no es melodía genérica
 * ============================================================================
 * 2026-11-09. El usuario pidió un género asiático TRADICIONAL con caras (Asia oriental y sudeste; la India sigue en
 * `indian`). Las caras (asiaFamily, recetas-y-paletas-data.js) declaran tempo, escala, bancos y batería; aquí vive lo
 * que esas tablas no pueden decir:
 *
 *   · LA TÓNICA DEL GAMELAN. Los bancos `saron-pelog` y `gangsa` tienen su afinación propia, cada tecla en su ranura
 *     MIDI (scripts/ingest/asia/README.md). Un gamelan no se transporta: si la canción sortea otra tónica, la escala
 *     por ranuras pide teclas que no existen y el sampler las estira. La cara declara `tonicaFija` (clase de altura) y
 *     el reroll la impone (fijarTonicaDeLaCara).
 *   · LA SEGUNDA VOZ DEL GAMELAN, en la heterofonía de la cara (melodico-secundario.js → adornarSegundaVoz):
 *       peking (Java): cada nota del balungan dos veces, a la octava si cabe — el saron pequeño que anticipa.
 *       kotekan (Bali): la mano que entrelaza; en los pasos donde el solista no ataca, la nota y su vecina de arriba
 *       de la escala alternando. Juntas, las dos voces dan la cortina continua de semicorcheas del kebyar.
 *   · LA PERCUSIÓN DE LA CARA, disparada desde el secuenciador como el taller de industrial (disparar, llamado en
 *     run-sequencer-step) sobre el banco `percusion-asia` (una pieza por tecla desde la 36). No va por una pista de
 *     clips A PROPÓSITO: medido el 11-09, los pases de clip la encajaban en la escala (el kenong 40 → 39, otra pieza)
 *     y la transportaban con la tónica (+7/+12: el gong se volvía bloque). Una pieza por tecla no es una altura.
 *       colotomico-jawa: el gong cierra cada gongan de 4 compases; kenong en cada compás, kempul a la mitad, ketuk
 *         en los contratiempos. Es el reloj que hace que la música de gamelan respire por ciclos.
 *       colotomico-bali: gong cada 2 compases, kempur a la mitad, kempli en cada tiempo (el pulso del kebyar) y el
 *         ceng-ceng a contratiempo; cada 8 compases, el ANGSEL: golpe de platillos y silencio en el último tiempo.
 *       kane-matsuri: el atarigane de la fiesta, «chan-chiki» con acento en el 1.
 *       ban-sizhu: la tablilla del director del conjunto de seda y bambú, un golpe por compás y el redoble de cierre.
 *       luogu: «dong dong QIANG» — el dagu manda y platillos y gong pequeño contestan; el gong grande abre el ciclo.
 *       janggu: el tambor del sanjo, por movimientos (lento, medio, vivo).
 *   · LOS PARCHES (segunda pasada, 11-09): taiko, dagu, janggu y kendang también salen de aquí, con acentos y forma
 *     por sección; la rejilla de batería de world calla en las caras de Asia (percusionPropia → drumPhaseGate).
 *   · LA FRASE DEL SOLISTA (frasearClip, lo último de la cadena de acabado): el saron anda a negras (balungan), el koto
 *     deja sonar y calla (ma), el sanjo cambia de frase con su movimiento, el erhu cierra la frase con aire. El tempo
 *     del sanjo por movimientos lo lleva TempoQueRespira (`movimientos` en la cara).
 *
 * Gongs con cola: el 11-04 el usuario quitó los gongs y las chapas con cola de INDUSTRIAL (metal-perc). Aquí el gong es
 * el reloj del género y suena espaciado (una vez por ciclo); si al oírlo molesta, se baja en NIVEL_DEL_GONG.
 *
 * Diagnóstico: window.AsiaIdioma.percusionDelCompas('colotomico-jawa', 3) → notas de ese compás.
 */
(function () {
  'use strict';

  // Teclas del banco percusion-asia (orden del manifest, en su `license`).
  const PIEZA = {
    gongAgeng: 36, gongAgeng2: 37, kempur: 38, kempli: 39, kempli2: 40, kajar: 41,
    cengAbierto: 42, cengCorto: 43, cengSeco: 44, cengRoce: 45,
    gongCalido: 46, gongMagiar: 47, gongSabi: 48, gongGrave: 49,
    bloqueAgudo: 65, bloqueMedio: 63, bloqueGrave: 61,
  };
  // Escala de nivel del gong (0..1): el oído decide.
  const NIVEL_DEL_GONG = 0.85;

  const nota = (altura, paso, duracion, velocidad) => (typeof createMidiNote === 'function'
    ? createMidiNote(altura, paso, duracion, velocidad)
    : { pitch: altura, startStep: paso, durationSteps: duracion, velocity: velocidad, selected: false });

  // El compás, del motor: un solo sitio de este archivo que sabe que hoy son 16 pasos (check:rejilla16).
  const pasosDelCompas = () => window.STEPS || 16;

  function recetaViva() {
    return (window.state && window.state.autoComposerSongRecipe) || {};
  }

  function esCaraDeAsia(receta) {
    return !!(receta && receta.subgenre && String(receta.subgenre).indexOf('asia-') === 0);
  }

  /** ¿La tónica de la canción se queda quieta? En las caras de asia, sí: ni el gamelan (sus teclas no existen en otra
   *  tonalidad) ni la cámara japonesa, china o coreana modulan dentro de una pieza. world sí deriva de compás en compás
   *  (capa de instrumento, plan tonal, variación): para estas caras se apagan los tres, como en las bandas. */
  function tonicaQuieta() {
    const st = window.state || {};
    return st.autoComposerAsiaMode === true && esCaraDeAsia(recetaViva());
  }

  /** SIN BAJO (11-09, medido: el plan de capas `asia` declara `bass` fuera, pero el veto del plan solo calla pistas
   *  melódicas y el contrabajo de world sonaba a rms 0,055 en solo). Ninguno de estos conjuntos lleva bajo: el grave
   *  lo dan el gong, el dagu y el taiko. Vacía el clip del bajo de una cara de asia; devuelve true si lo hizo. */
  function sinBajo(midiClip, traceComposition) {
    const st = window.state || {};
    if (st.autoComposerAsiaMode !== true || !esCaraDeAsia(recetaViva()) || !midiClip) return false;
    midiClip.notes = [];
    midiClip.modifiedAt = (Number(midiClip.modifiedAt) || 0) + 1;   // versión, no hora (check:motorpuro)
    if (typeof traceComposition === 'function') traceComposition({ generator: 'AsiaSinBajo', role: 'bass-muted' });
    return true;
  }

  /** Impone la tónica de la cara (clase de altura 0-11) en la canción recién sorteada, a la octava más cercana. */
  function fijarTonicaDeLaCara() {
    const st = window.state;
    const receta = recetaViva();
    if (!st || !Number.isFinite(receta.tonicaFija)) return null;
    const raizViva = Number(st.autoComposerPhraseRoot);
    if (!Number.isFinite(raizViva)) return null;
    const salto = (((receta.tonicaFija - raizViva) % 12) + 12) % 12;
    const raizNueva = raizViva + (salto > 6 ? salto - 12 : salto);
    if (raizNueva === raizViva) return raizViva;
    st.autoComposerPhraseRoot = raizNueva;
    // Lo escrito en la tónica anterior está en otra tonalidad (la misma limpieza que EnlaceDeCancion.imponerTono).
    try { window.limpiarMaterialDeOtraTonalidad?.('tonica'); } catch (e) { window.RedDeFallos?.avisar(e, 'AsiaIdioma: limpiar al fijar la tónica'); }
    return raizNueva;
  }

  /** La escala viva como clases de altura absolutas (para la vecina de arriba del kotekan). */
  function clasesDeLaEscala() {
    const st = window.state || {};
    const pasos = typeof window.buildAutoComposerScaleSteps === 'function'
      ? window.buildAutoComposerScaleSteps(recetaViva().scale || st.autoComposerScale || 'pentatonic') : [0, 2, 4, 7, 9];
    const tonica = Number(st.autoComposerPhraseRoot) || 48;
    return new Set(pasos.map((intervalo) => (((tonica + intervalo) % 12) + 12) % 12));
  }

  function vecinaDeArriba(altura, clases) {
    for (let salto = 1; salto <= 6; salto += 1) if (clases.has(((altura + salto) % 12 + 12) % 12)) return altura + salto;
    return altura + 2;
  }

  /**
   * La segunda voz del gamelan. Recibe la copia de la tonada del solista; devuelve las notas adornadas, o null si
   * el banco no es de gamelan (sigue la heterofonía oriental de siempre).
   */
  function adornarSegundaVoz(notas, banco) {
    const ordenadas = notas.slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    if (/saron/.test(banco)) {
      // PEKING: cada nota del balungan dos veces en corcheas, a la octava si cabe en el banco (62-84).
      const salida = [];
      for (const original of ordenadas) {
        const inicio = Number(original.startStep);
        const duracion = Math.max(1, Math.round(Number(original.durationSteps) || 1));
        const altura = Number(original.pitch) + 12 <= 84 ? Number(original.pitch) + 12 : Number(original.pitch);
        const velocidad = Math.round((Number(original.velocity) || 80) * 0.78);
        if (duracion >= 4) {
          salida.push(nota(altura, inicio, 2, velocidad));
          salida.push(nota(altura, inicio + 2, 2, Math.round(velocidad * 0.85)));
        } else {
          salida.push(nota(altura, inicio, duracion, velocidad));
        }
      }
      return salida.length >= 3 ? salida : null;
    }
    if (/gangsa/.test(banco)) {
      // KOTEKAN: en cada semicorchea libre del solista, la nota que suena y su vecina de arriba, alternando.
      if (!ordenadas.length) return null;
      const clases = clasesDeLaEscala();
      const ocupados = new Set(ordenadas.map((n) => Math.round(Number(n.startStep))));
      const fin = Math.max(...ordenadas.map((n) => Number(n.startStep) + Math.max(1, Number(n.durationSteps) || 1)));
      const salida = [];
      let actual = 0;
      for (let paso = Math.round(Number(ordenadas[0].startStep)); paso < fin; paso += 1) {
        while (actual + 1 < ordenadas.length && Number(ordenadas[actual + 1].startStep) <= paso) actual += 1;
        if (ocupados.has(paso)) continue;
        const base = Number(ordenadas[actual].pitch);
        const altura = paso % 2 ? vecinaDeArriba(base, clases) : base;
        if (altura > 98) continue;
        salida.push(nota(altura, paso, 1, paso % 4 === 2 ? 70 : 58));
      }
      return salida.length >= 4 ? salida : null;
    }
    return null;
  }

  // ── LA FRASE DEL SOLISTA (11-09, segunda pasada) ────────────────────────────────────────────────────────────────
  // Medido en las siete caras: el mismo generador de melodía para todas —6-8 ataques por compás, el 90-110 % del
  // compás ocupado, ni un silencio en 64 compases— toque quien toque y vaya a 60 o a 140. Cada tradición frasea a su
  // manera, y eso es lo que más las separa después del timbre:
  //   balungan (gamelan de Java): el saron no canta, ANDA: una nota por tiempo, iguales, y la cuarta de cada compás
  //     es donde descansa (seleh). Con eso el peking de la segunda voz dobla cada nota y el ciclo de gongs tiene qué
  //     puntuar. En la parte alta el paso se dobla a corcheas donde la tonada las trae.
  //   ma (cámara japonesa): la cuerda se pulsa y se deja sonar. Fuera las semicorcheas de paso, cuatro ataques por
  //     compás como mucho, y el último tiempo de cada frase de dos compases no se toca: es el silencio el que frasea.
  //   movimiento (sanjo): lento al empezar —como el ma, y aún más ancho—, andado en el cuerpo con su respiro cada
  //     cuatro compases, y vivo y sin huecos en la parte alta (movimientoDelSanjo; el tempo lo lleva `movimientos`).
  //   aliento (seda y bambú): el arco del erhu cierra la frase de cuatro compases tenido y deja un tiempo de aire.
  const FRASEO_DE_LA_CARA = { 'gamelan-jawa': 'balungan', sankyoku: 'ma', sanjo: 'movimiento', sizhu: 'aliento' };

  function andarComoBalungan(ordenadas, pasosPorCompas, alta) {
    const tiempo = pasosPorCompas / 4;
    const porTiempo = new Map();
    for (const original of ordenadas) {
      const cual = Math.floor(Number(original.startStep) / tiempo);
      if (!porTiempo.has(cual)) porTiempo.set(cual, []);
      porTiempo.get(cual).push(original);
    }
    const salida = [];
    for (const [cual, delTiempo] of porTiempo) {
      const enElTiempo = delTiempo[0];
      const aMitad = alta ? delTiempo.find((otra) => otra !== enElTiempo && Number(otra.startStep) >= cual * tiempo + tiempo / 2 && Number(otra.pitch) !== Number(enElTiempo.pitch)) : null;
      const esSeleh = (((cual % 4) + 4) % 4) === 3;
      salida.push({ ...enElTiempo, startStep: cual * tiempo, durationSteps: aMitad ? tiempo / 2 : tiempo, velocity: esSeleh ? 88 : (cual % 2 ? 78 : 72) });
      if (aMitad) salida.push({ ...aMitad, startStep: cual * tiempo + tiempo / 2, durationSteps: tiempo / 2, velocity: 66 });
    }
    return salida;
  }

  /** Deja como mucho `tope` ataques por compás (caen primero las semicorcheas de paso) y calla el final de la frase. */
  function dejarSonar(ordenadas, pasosPorCompas, compasInicial, opciones) {
    const { tope, compasesPorFrase, pasosDeAire } = opciones;
    const largoDeFrase = pasosPorCompas * compasesPorFrase;
    const absoluto = (unaNota) => compasInicial * pasosPorCompas + Number(unaNota.startStep);
    const fueraDelAire = ordenadas.filter((unaNota) => (absoluto(unaNota) % largoDeFrase) < largoDeFrase - pasosDeAire);
    const porCompas = new Map();
    for (const unaNota of fueraDelAire) {
      const cual = Math.floor(Number(unaNota.startStep) / pasosPorCompas);
      if (!porCompas.has(cual)) porCompas.set(cual, []);
      porCompas.get(cual).push(unaNota);
    }
    const salida = [];
    for (const delCompas of porCompas.values()) {
      // Peso de un ataque: el uno del compás, luego el tiempo, la corchea y la semicorchea; a igualdad, la más larga.
      const peso = (unaNota) => { const enCompas = Math.round(Number(unaNota.startStep)) % pasosPorCompas; const paso = enCompas % 4; return (enCompas === 0 ? 400 : paso === 0 ? 300 : paso === 2 ? 200 : 100) + Math.min(16, Number(unaNota.durationSteps) || 1); };
      const elegidas = delCompas.slice().sort((a, b) => peso(b) - peso(a)).slice(0, tope);
      salida.push(...delCompas.filter((unaNota) => elegidas.includes(unaNota)));
    }
    // Y lo que queda SUENA hasta la nota siguiente (o hasta el aire): la cuerda pulsada no se apaga con la mano, y la
    // flauta que dobla la tonada en heterofonía copia estas duraciones — con las de una semicorchea picaba cada nota.
    if (opciones.tenidas) {
      const baseDelClip = compasInicial * pasosPorCompas;
      salida.forEach((unaNota, indice) => {
        const inicio = Number(unaNota.startStep);
        const absoluto = baseDelClip + inicio;
        const inicioDelAire = absoluto - (absoluto % largoDeFrase) + largoDeFrase - pasosDeAire;
        const siguiente = salida[indice + 1] ? Number(salida[indice + 1].startStep) : Infinity;
        const hasta = Math.min(siguiente, inicio + (inicioDelAire - absoluto), inicio + 12);
        if (hasta - inicio > (Number(unaNota.durationSteps) || 1)) unaNota.durationSteps = hasta - inicio;
      });
    }
    return salida;
  }

  /**
   * La frase del solista a la manera de su cara. Recibe las notas del clip (pasos relativos al clip) y devuelve las
   * que se tocan; las caras sin fraseo propio (matsuri, luogu: la flauta ya respira en wind-phrasing; kebyar: la
   * cortina de las gangsa no se abre) salen como entran. Nunca deja un clip con notas vacío.
   */
  function frasearSolista(notas, opciones) {
    if (!Array.isArray(notas) || notas.length < 2 || !percusionPropia()) return notas;
    const manera = FRASEO_DE_LA_CARA[String(recetaViva().name || '')];
    if (!manera) return notas;
    const pasosPorCompas = Math.max(4, Math.round(Number(opciones && opciones.pasosPorCompas) || pasosDelCompas()));
    const compasInicial = Math.max(0, Math.round(Number(opciones && opciones.compasInicial) || 0));
    const ordenadas = notas.filter((unaNota) => unaNota && Number.isFinite(Number(unaNota.startStep))).slice().sort((a, b) => Number(a.startStep) - Number(b.startStep));
    // Los clips se escriben por adelantado: manda la fase donde SONARÁ el compás, no la de ahora (medido: el sanjo
    // entraba en su movimiento vivo con la frase rala del medio, y volvía al medio con la del vivo).
    const faseDelClip = typeof window.getAutoComposerPhaseAtBar === 'function' ? window.getAutoComposerPhaseAtBar(compasInicial) : null;
    const lugar = faseDelClip && faseDelClip.key ? { fase: String(faseDelClip.key).toLowerCase(), intro: ES_INTRO.test(String(faseDelClip.key).toLowerCase()), alta: ES_ALTA.test(String(faseDelClip.key).toLowerCase()), compasEnFase: 99 } : lugarEnLaCancion();
    let salida = ordenadas;
    if (manera === 'balungan') salida = andarComoBalungan(ordenadas, pasosPorCompas, lugar.alta);
    else if (manera === 'ma') salida = dejarSonar(ordenadas, pasosPorCompas, compasInicial, { tope: 4, compasesPorFrase: 2, pasosDeAire: 4, tenidas: true });
    else if (manera === 'movimiento') {
      const movimiento = movimientoDelSanjo(lugar);
      if (movimiento === 'lento') salida = dejarSonar(ordenadas, pasosPorCompas, compasInicial, { tope: 3, compasesPorFrase: 2, pasosDeAire: 4, tenidas: true });
      else if (movimiento === 'medio') salida = dejarSonar(ordenadas, pasosPorCompas, compasInicial, { tope: 6, compasesPorFrase: 4, pasosDeAire: 3, tenidas: true });
    } else if (manera === 'aliento') {
      salida = dejarSonar(ordenadas, pasosPorCompas, compasInicial, { tope: 16, compasesPorFrase: 4, pasosDeAire: 4 });
      // La última nota antes del aire se queda tenida hasta él (el arco cierra la frase, no la corta) y ninguna lo pisa.
      const largoDeFrase = pasosPorCompas * 4;
      const baseDelClip = compasInicial * pasosPorCompas;
      salida.forEach((unaNota, indice) => {
        const absoluto = baseDelClip + Number(unaNota.startStep);
        const inicioDelAire = absoluto - (absoluto % largoDeFrase) + largoDeFrase - 4;
        const siguiente = salida[indice + 1];
        const esLaUltimaDeLaFrase = !siguiente || baseDelClip + Number(siguiente.startStep) >= inicioDelAire;
        const hastaElAire = inicioDelAire - absoluto;
        if (esLaUltimaDeLaFrase && hastaElAire <= pasosPorCompas) unaNota.durationSteps = Math.max(1, hastaElAire);
        else if ((Number(unaNota.durationSteps) || 1) > hastaElAire) unaNota.durationSteps = Math.max(1, hastaElAire);
      });
    }
    return salida.length ? salida : notas;
  }

  /** Lo último de la cadena de escritura de un clip (refresh-managed-clip-midi): la frase del solista de la cara.
   *  Va al final porque el motor de tema y el período del solista reescriben la línea después de su ruta (medido:
   *  puesto en la ruta del lead, el balungan solo sobrevivía en la intro). Aplicarlo dos veces da lo mismo. */
  function frasearClip(clip) {
    try {
      if (!clip || String(clip.trackId || '').toLowerCase() !== 'lead' || !percusionPropia()) return false;
      const midiClip = clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
      if (!midiClip || !Array.isArray(midiClip.notes) || midiClip.notes.length < 2) return false;
      const frase = frasearSolista(midiClip.notes, { compasInicial: Math.max(0, Math.round(Number(clip.startBar) || 0)), pasosPorCompas: pasosDelCompas() });
      if (frase === midiClip.notes) return false;
      midiClip.notes = frase;
      return true;
    } catch (e) { window.RedDeFallos?.avisar(e, 'AsiaIdioma.frasearClip'); return false; }
  }

  // ── LOS PARCHES (11-09, segunda pasada) ─────────────────────────────────────────────────────────────────────────
  // Medido con el arnés en las siete caras: la batería que sonaba NO era la de la cara. Las caras viven sobre world y
  // su rejilla la escribían seis manos de world —la variante sorteada, la palmada de la base (el kit de Asia no tiene
  // palmada: sonaba la de otro kit, a contratiempo, en todas), el charles euclídeo sobre los bloques de templo, los
  // rellenos, las mutaciones por compás—: sizhu, que declara «sin percusión», llevaba bombo, caja, charles y palmada;
  // el taiko del matsuri era un charles a semicorcheas. Y la rejilla no sabe de acentos: todos los golpes iguales.
  // Ahora TODO parche de una cara de Asia sale de aquí (drumPhaseGate calla la rejilla: percusionPropia) con su
  // dinámica y su forma: la intro la abre el tambor solo, el pico aprieta, la frase de 4 cierra y la de 8 corta.
  // Voces sobre el banco percusion-asia (medidas: el taiko son seis tomas del mismo golpe a 90 Hz; el dagu, centro y
  // borde a 90-128 Hz con cola de más de un segundo; el aro, un chasquido):
  const TOMAS_DE_TAIKO = [66, 67, 68, 69, 70, 71];
  // Nivel de los parches frente a gongs y metales (0..1): el oído decide. Medido en un render de matsuri (11-10): con
  // los parches al nivel de los gongs el bus de percusión quedaba 7,3 dB sobre las flautas; a 0,62 queda unos 3 dB
  // por encima —el tambor manda en la fiesta, sin tapar la tonada—.
  const NIVEL_DE_LOS_PARCHES = 0.62;
  const ES_PARCHE = (pieza) => (pieza >= 50 && pieza <= 55) || pieza >= 66;
  const golpe = (pieza, paso, velocidad, extra) => ({ pitch: pieza, startStep: paso, durationSteps: 1, velocity: Math.max(1, Math.min(127, Math.round(velocidad))), ...(extra || {}) });
  const turno = (compas, paso, cuantas) => (((compas * 5 + Math.round(paso)) % cuantas) + cuantas) % cuantas;
  const VOZ = {
    // o-daiko: el tambor grande, una toma distinta cada golpe (seis iguales seguidas suenan a máquina).
    odaiko: (compas, paso, velocidad) => golpe(TOMAS_DE_TAIKO[turno(compas, paso, 6)], paso, velocidad),
    // shime-daiko: no hay muestra; el mismo parche una octava arriba y cortado es un tambor pequeño y tenso.
    shime: (compas, paso, velocidad) => golpe(TOMAS_DE_TAIKO[turno(compas, paso + 1, 6)], paso, velocidad, { detune: 1200, corte: 0.16 }),
    aro: (compas, paso, velocidad) => golpe(turno(compas, paso, 2) ? 55 : 54, paso, velocidad),
    // dagu: fuerte al centro; el suave tiene su propia toma (menos ataque, cola más corta).
    dagu: (compas, paso, velocidad) => golpe(velocidad >= 78 ? 50 : 51, paso, velocidad, velocidad >= 78 ? null : { corte: 0.5 }),
    // janggu: kung, el parche grave de la mano (corto y algo más agudo que un dagu); deok, la varilla en el otro.
    kung: (compas, paso, velocidad) => golpe(51, paso, velocidad, { detune: 400, corte: 0.3 }),
    deok: (compas, paso, velocidad) => golpe(54, paso, velocidad),
    // kendang: dos parches que se contestan (el grave, corto; el agudo, palmada en el aro).
    kendangGrave: (compas, paso, velocidad) => golpe(51, paso, velocidad, { detune: 700, corte: 0.2 }),
    kendangAgudo: (compas, paso, velocidad) => golpe(55, paso, velocidad),
  };
  const ES_INTRO = /intro/;
  const ES_ALTA = /peak|drop|chorus|climax|final/;

  /** Dónde está la canción para el percusionista: fase, compás dentro de ella y si es la parte alta. */
  function lugarEnLaCancion() {
    const st = window.state || {};
    const fase = String(st.autoComposerMacroPhase || '').toLowerCase();
    const enFase = Number(st.autoComposerMacroPhaseBarAbs) - Number(st.autoComposerMacroPhaseSinceBar);
    return { fase, intro: ES_INTRO.test(fase), alta: ES_ALTA.test(fase), compasEnFase: Number.isFinite(enFase) && enFase >= 0 ? Math.round(enFase) : 99 };
  }

  // Matsuri bayashi. La intro es el oroshi: el o-daiko solo, cada vez más junto, hasta que entra el conjunto. Luego
  // el shime corre («ten-tsuku»), el kane dice «chan-chiki» y el o-daiko marca; en el pico, «don-doko». La frase de
  // cuatro cierra con tres golpes y la de ocho, en el pico, corta en seco: todos a la vez y un tiempo de aire.
  function parchesDeMatsuri(compas, lugar) {
    const golpes = [];
    if (lugar.intro && lugar.compasEnFase < 4) {
      const pasosDelOroshi = [[0], [0, 8], [0, 6, 12], [0, 4, 8, 11, 13, 14, 15]][lugar.compasEnFase];
      pasosDelOroshi.forEach((paso, indice) => golpes.push(VOZ.odaiko(compas, paso, 76 + lugar.compasEnFase * 6 + (indice === 0 ? 10 : 0))));
      return golpes;
    }
    const corte = lugar.alta && compas % 8 === 7;
    const ultimoPaso = corte ? 10 : 15;
    [[0, 82], [4, 54], [6, 62], [8, 70], [12, 54], [14, 62]].forEach(([paso, velocidad]) => { if (paso <= ultimoPaso) golpes.push(golpe(PIEZA.kajar, paso, velocidad)); });
    for (let tiempo = 0; tiempo < 4; tiempo += 1) {
      [[0, tiempo % 2 ? 78 : 88], [2, 46], [3, 56]].forEach(([dentro, velocidad]) => { if (tiempo * 4 + dentro <= ultimoPaso) golpes.push(VOZ.shime(compas, tiempo * 4 + dentro, velocidad)); });
    }
    let delGrande;
    if (corte) delGrande = [[0, 108], [4, 100], [8, 108], [10, 112]];
    else if (lugar.intro) delGrande = [[0, 92]];
    else if (compas % 4 === 3) delGrande = [[0, 104], [4, 90], [8, 100], [10, 96]];
    else if (lugar.alta) delGrande = [[0, 106], [2, 62], [3, 70], [4, 96], [6, 62], [7, 70], [8, 104], [12, 92], [14, 78]];
    else delGrande = compas % 4 === 1 ? [[0, 100], [6, 70], [8, 90], [14, 76]] : [[0, 100], [8, 90], [14, 76]];
    delGrande.forEach(([paso, velocidad]) => golpes.push(VOZ.odaiko(compas, paso, velocidad)));
    return golpes;
  }

  // Luogu, la danza del león. El dagu manda y los metales contestan: «dong dong QIANG», dos veces, «dong QIANG dong
  // QIANG» y el cierre con redoble hacia el gong grande. QIANG = platillos (bo) y gong pequeño (xiaoluo) a la vez.
  // La intro es la llamada del tambor: aro, aro doblado, redoble que crece y tres golpes. En el pico los platillos
  // van a cada tiempo y el dagu rueda en corcheas.
  function parchesDeLuogu(compas, lugar) {
    const golpes = [];
    const qiang = (paso, velocidad) => { golpes.push(golpe(PIEZA.cengSeco, paso, velocidad)); golpes.push(golpe(PIEZA.kempli, paso, velocidad - 8)); };
    if (lugar.intro && lugar.compasEnFase < 4) {
      if (lugar.compasEnFase === 0) [0, 4, 8, 12].forEach((paso) => golpes.push(VOZ.aro(compas, paso, 62)));
      else if (lugar.compasEnFase === 1) [0, 2, 4, 6, 8, 10, 12, 14].forEach((paso, indice) => golpes.push(VOZ.aro(compas, paso, 54 + indice * 3)));
      else if (lugar.compasEnFase === 2) for (let paso = 0; paso < pasosDelCompas(); paso += 1) golpes.push(VOZ.dagu(compas, paso, 40 + paso * 2.4));
      else { [[0, 104], [4, 104], [8, 110]].forEach(([paso, velocidad]) => golpes.push(VOZ.dagu(compas, paso, velocidad))); qiang(8, 92); }
      return golpes;
    }
    const frase = compas % 4;
    if (compas % (lugar.alta ? 2 : 4) === 0) golpes.push(golpe(PIEZA.gongCalido, 0, 98 * NIVEL_DEL_GONG));
    if (lugar.alta && frase !== 3) {
      [[0, 104], [2, 62], [3, 54], [4, 94], [6, 62], [8, 104], [10, 62], [11, 54], [12, 94], [14, 68], [15, 74]].forEach(([paso, velocidad]) => golpes.push(VOZ.dagu(compas, paso, velocidad)));
      [0, 4, 8, 12].forEach((paso) => golpes.push(golpe(PIEZA.cengSeco, paso, paso % 8 ? 70 : 60)));
      [4, 12].forEach((paso) => golpes.push(golpe(PIEZA.kempli, paso, 64)));
    } else if (frase === 2) {
      [[0, 100], [8, 96]].forEach(([paso, velocidad]) => golpes.push(VOZ.dagu(compas, paso, velocidad)));
      [2, 6, 10, 14].forEach((paso) => golpes.push(VOZ.dagu(compas, paso, 52)));
      qiang(4, 78); qiang(12, 82);
    } else if (frase === 3) {
      [[0, 100], [4, 92]].forEach(([paso, velocidad]) => golpes.push(VOZ.dagu(compas, paso, velocidad)));
      qiang(8, 84);
      [10, 11, 12, 13, 14, 15].forEach((paso, indice) => golpes.push(VOZ.dagu(compas, paso, 50 + indice * 7)));
    } else {
      [[0, 100], [2, 54], [4, 92], [6, 54]].forEach(([paso, velocidad]) => golpes.push(VOZ.dagu(compas, paso, velocidad)));
      qiang(8, 80);
      [[12, 58], [14, 50]].forEach(([paso, velocidad]) => golpes.push(VOZ.aro(compas, paso, velocidad)));
    }
    return golpes;
  }

  // Sanjo: el janggu acompaña al gayageum por MOVIMIENTOS, de lento a vivo (movimientoDelSanjo): el ciclo ancho del
  // comienzo (un golpe de los dos parches y casi nada más), el andar del medio con su acento de varilla a tres
  // cuartos del ciclo, y el vivo del final, que no para.
  function parchesDeSanjo(compas, lugar) {
    const movimiento = movimientoDelSanjo(lugar);
    const ciclo = {
      lento: [['kung', 0, 78], ['deok', 0, 60], ['kung', 8, 46], ['deok', 12, 54], ['deok', 14, 34]],
      medio: [['kung', 0, 86], ['deok', 0, 66], ['kung', 4, 54], ['deok', 6, 62], ['kung', 8, 62], ['deok', 10, 46], ['deok', 11, 38], ['deok', 12, 88], ['kung', 14, 50]],
      vivo: [['kung', 0, 92], ['deok', 0, 70], ['deok', 2, 48], ['kung', 4, 60], ['deok', 6, 72], ['kung', 7, 44], ['kung', 8, 84], ['deok', 8, 60], ['deok', 10, 50], ['kung', 12, 58], ['deok', 14, 78]],
    }[movimiento];
    const golpes = ciclo.map(([voz, paso, velocidad]) => VOZ[voz](compas, paso, velocidad));
    // La varilla redobla al cerrar la frase de cuatro (salvo en el lento, que no se llena nunca).
    if (movimiento !== 'lento' && compas % 4 === 3) [13, 15].forEach((paso, indice) => golpes.push(VOZ.deok(compas, paso, 44 + indice * 12)));
    return golpes;
  }

  /** El movimiento del sanjo según la sección: lento en la intro, medio en el cuerpo, vivo en la parte alta. */
  function movimientoDelSanjo(lugar) {
    const donde = lugar || lugarEnLaCancion();
    if (donde.intro) return 'lento';
    return donde.alta ? 'vivo' : 'medio';
  }

  // Kendang del kebyar: los dos parches se contestan a semicorcheas debajo de las gangsa. En el angsel (cada ocho
  // compases, con los platillos de colotomico-bali) da la señal —se llena— y calla con todos en el último tiempo.
  function parchesDeKebyar(compas, lugar) {
    const golpes = [];
    if (lugar.intro && lugar.compasEnFase === 0) {
      // «Kebyar»: estallar. La pieza abre con todo el conjunto en un solo golpe.
      golpes.push(golpe(PIEZA.cengAbierto, 0, 104)); golpes.push(VOZ.dagu(compas, 0, 110));
      return golpes;
    }
    if (lugar.intro && lugar.compasEnFase < 4) return golpes;   // tras el estallido, gangsa y gongs solos
    const angsel = compas % 8 === 7;
    const graves = angsel ? [[0, 86], [2, 70], [4, 80], [6, 74], [8, 90], [10, 96]] : [[0, 84], [3, 58], [6, 66], [10, 72], [13, 58]];
    const agudos = angsel ? [[1, 60], [3, 64], [5, 66], [7, 70], [9, 76], [11, 84]] : [[2, 62], [5, 50], [8, 68], [11, 54], [14, 64], [15, 46]];
    const lleno = lugar.alta && !angsel ? [[1, 40], [7, 42], [9, 40]] : [];
    graves.forEach(([paso, velocidad]) => golpes.push(VOZ.kendangGrave(compas, paso, velocidad)));
    agudos.concat(lleno).forEach(([paso, velocidad]) => golpes.push(VOZ.kendangAgudo(compas, paso, velocidad)));
    if (angsel) golpes.push(VOZ.dagu(compas, 12, 106));
    return golpes;
  }

  // Kendang de Java: casi no se oye, pero es quien avisa al gong. Un toque por compás y, en el último del gongan,
  // la llamada que crece hasta el golpe.
  function parchesDeJawa(compas, lugar) {
    if (lugar.intro && lugar.compasEnFase < 4) return [];
    if (compas % 4 === 3) return [[8, 40], [10, 36], [12, 46], [13, 40], [14, 54]].map(([paso, velocidad]) => VOZ.kendangGrave(compas, paso, velocidad));
    return [VOZ.kendangGrave(compas, 4, 34), VOZ.kendangAgudo(compas, 12, 30)];
  }

  /**
   * Los golpes de un compás de la canción para el modo de la cara: gongs, metales y parches. Cada golpe lleva paso
   * (dentro del compás), tecla de percusion-asia, velocidad y, si hace falta, `detune` (cents) y `corte` (s).
   * `lugar` (opcional): { fase, intro, alta, compasEnFase }; sin él se lee de la canción viva.
   */
  function percusionDelCompas(modo, compas, lugarPedido) {
    const SPB = pasosDelCompas();
    const tiempo = SPB / 4;
    const lugar = lugarPedido || lugarEnLaCancion();
    const gong = (velocidad) => Math.round(velocidad * NIVEL_DEL_GONG);
    const golpes = [];
    if (modo === 'colotomico-jawa') {
      const enElCiclo = compas % 4;
      if (enElCiclo === 0) golpes.push(golpe(PIEZA.gongAgeng, 0, gong(100)));
      else golpes.push(golpe(PIEZA.kempli2, 0, 70));                       // kenong
      if (enElCiclo !== 0) golpes.push(golpe(PIEZA.kempur, tiempo * 2, 64)); // kempul
      [tiempo / 2, tiempo * 1.5, tiempo * 2.5, tiempo * 3.5].forEach((paso) => golpes.push(golpe(PIEZA.kajar, paso, 40))); // ketuk
      golpes.push(...parchesDeJawa(compas, lugar));
    } else if (modo === 'colotomico-bali') {
      const enElCiclo = compas % 2;
      const angsel = compas % 8 === 7;
      const soloElPulso = lugar.intro && lugar.compasEnFase < 4;
      if (enElCiclo === 0) golpes.push(golpe(compas % 4 === 0 ? PIEZA.gongAgeng : PIEZA.gongAgeng2, 0, gong(96)));
      else golpes.push(golpe(PIEZA.kempur, tiempo * 2, 72));
      for (let pulso = 0; pulso < 4; pulso += 1) {
        if (angsel && pulso === 3) break;
        golpes.push(golpe(PIEZA.kempli, pulso * tiempo, pulso === 0 ? 74 : 56));
        if (!soloElPulso) golpes.push(golpe(pulso % 2 ? PIEZA.cengSeco : PIEZA.cengCorto, pulso * tiempo + tiempo / 2, 48));
      }
      if (angsel) golpes.push(golpe(PIEZA.cengAbierto, tiempo * 3, 96));   // el corte de todos, y luego aire
      golpes.push(...parchesDeKebyar(compas, lugar));
    } else if (modo === 'kane-matsuri') {
      golpes.push(...parchesDeMatsuri(compas, lugar));
    } else if (modo === 'ban-sizhu') {
      golpes.push(golpe(PIEZA.bloqueAgudo, 0, 72));
      golpes.push(golpe(PIEZA.bloqueMedio, tiempo * 2, 40));
      if (compas % 4 === 3) [3, 2, 1].forEach((antes, indice) => golpes.push(golpe(PIEZA.bloqueAgudo, SPB - antes, 46 + indice * 10)));
    } else if (modo === 'luogu') {
      golpes.push(...parchesDeLuogu(compas, lugar));
    } else if (modo === 'janggu') {
      golpes.push(...parchesDeSanjo(compas, lugar));
    }
    return golpes;
  }

  // ── El disparo, paso a paso ─────────────────────────────────────────────────────────────────────────────────────
  const BANCO = 'percusion-asia';
  const NIVEL_DE_LA_PERCUSION = 0.75;   // ganancia de un golpe a velocidad 127 (las piezas están a −1/−3/−4 dBFS)
  const diagnostico = { golpes: 0, ultimoMotivoDeSilencio: '', porPieza: {} };
  let golpesDelCompas = { compas: -1, modo: '', porPaso: new Map() };

  function bancoListo() {
    if (typeof window.isBankCached !== 'function') return false;
    if (window.isBankCached(BANCO)) return true;
    // Solo si no hay otra precarga en vuelo: pedirla en cada paso cortaba la anterior («la última gana»,
    // bank-preload.js) y el banco no terminaba nunca de llegar (medido 11-09: matsuri sin un gong en 10 s).
    const enVuelo = (typeof window.precargasDeBancosActivas === 'function') ? window.precargasDeBancosActivas() : 0;
    if (enVuelo === 0 && typeof window.preloadInstrumentBanks === 'function') {
      try { const promesa = window.preloadInstrumentBanks([BANCO]); if (promesa && promesa.catch) promesa.catch(() => {}); } catch (e) { window.RedDeFallos?.avisar(e, 'AsiaIdioma: precargar la percusión'); }
    }
    return false;
  }

  /** EL EXPORT ESPERA A LOS GONGS (11-09, medido: el render offline va más rápido que el tiempo real y la precarga del
   *  export —cortada por otra tanda— no los traía; kebyar salía sin un solo gong). Carga el banco directamente y espera. */
  async function asegurarParaExport() {
    const st = window.state || {};
    if (st.autoComposerAsiaMode !== true || window.isBankCached?.(BANCO)) return false;
    const spec = (window.INSTRUMENT_REAL_SAMPLER_BANKS || {})[BANCO];
    if (!spec || typeof window.loadRealInstrumentSamplerBank !== 'function') return false;
    try { await window.loadRealInstrumentSamplerBank(BANCO, spec, false, false, {}); } catch (e) { window.RedDeFallos?.avisar(e, 'AsiaIdioma: cargar los gongs para el export'); }
    return window.isBankCached?.(BANCO) === true;
  }

  /** Llamado por el secuenciador en cada paso (run-sequencer-step). Devuelve los golpes disparados. */
  function disparar(seqStep, tiempo) {
    const st = window.state || {};
    const receta = recetaViva();
    if (st.autoComposerAsiaMode !== true || !esModoDeAsia(receta.percusion)) return 0;
    if (st.__songFinalTacet) return 0;
    const seccion = String(st.autoComposerMacroPhase || '').toLowerCase();
    if (/^(break|breakdown)$/.test(seccion)) { diagnostico.ultimoMotivoDeSilencio = 'calla en el break'; return 0; }
    if (!bancoListo()) { diagnostico.ultimoMotivoDeSilencio = 'banco sin cargar'; return 0; }
    const pasos = pasosDelCompas();
    const paso = ((Math.round(Number(seqStep) || 0) % pasos) + pasos) % pasos;
    const compas = Math.round(Number(st.autoComposerBarsSinceGenreChange) || 0);
    if (golpesDelCompas.compas !== compas || golpesDelCompas.modo !== receta.percusion) {
      const porPaso = new Map();
      for (const golpeDelCompas of percusionDelCompas(receta.percusion, compas)) {
        const enPaso = Math.round(Number(golpeDelCompas.startStep));
        if (!porPaso.has(enPaso)) porPaso.set(enPaso, []);
        porPaso.get(enPaso).push(golpeDelCompas);
      }
      golpesDelCompas = { compas, modo: receta.percusion, porPaso };
    }
    const delPaso = golpesDelCompas.porPaso.get(paso) || [];
    const contexto = window.audioCtx;
    if (!contexto || !window.PercusionDeMuestras || typeof window.PercusionDeMuestras.tocarBuffer !== 'function') return 0;
    for (const golpeDelPaso of delPaso) {
      const nivel = NIVEL_DE_LA_PERCUSION * (ES_PARCHE(golpeDelPaso.pitch) ? NIVEL_DE_LOS_PARCHES : 1) * Math.pow((Number(golpeDelPaso.velocity) || 80) / 127, 1.4);
      window.PercusionDeMuestras.tocarBuffer(BANCO, golpeDelPaso.pitch, tiempo, nivel, Number(golpeDelPaso.detune) || 0, contexto, null, golpeDelPaso.corte ? { duracion: golpeDelPaso.corte } : {});
      diagnostico.golpes += 1;
      diagnostico.porPieza[golpeDelPaso.pitch] = (diagnostico.porPieza[golpeDelPaso.pitch] || 0) + 1;
    }
    return delPaso.length;
  }

  const MODOS_DE_PERCUSION = new Set(['colotomico-jawa', 'colotomico-bali', 'kane-matsuri', 'ban-sizhu', 'luogu', 'janggu']);

  /** ¿La cara viva declara un modo de percusión de Asia? */
  function esModoDeAsia(modo) { return MODOS_DE_PERCUSION.has(String(modo || '')); }

  /** ¿La cara toca un teclado afinado a su manera (gamelan: `tonicaFija`)? Su segunda voz sale ya colocada de
   *  adornarSegundaVoz —dentro del banco, una octava sobre el balungan— y el pliegue de registro no la mueve
   *  (melodico-secundario.js). */
  function tecladoFijo() {
    return percusionPropia() && Number.isFinite(recetaViva().tonicaFija);
  }

  /** ¿La percusión de la canción viva es de aquí? En toda cara de Asia, sí: la rejilla de world calla (drumPhaseGate). */
  function percusionPropia() {
    const st = window.state || {};
    return st.autoComposerAsiaMode === true && esCaraDeAsia(recetaViva());
  }

  window.AsiaIdioma = { disparar, diagnostico, asegurarParaExport, sinBajo, fijarTonicaDeLaCara, tonicaQuieta, adornarSegundaVoz, frasearSolista, frasearClip, percusionDelCompas, percusionPropia, tecladoFijo, movimientoDelSanjo, esModoDeAsia, esCaraDeAsia, PIEZA };
})();
