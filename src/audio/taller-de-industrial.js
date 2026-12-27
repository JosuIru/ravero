/**
 * EL TALLER DE INDUSTRIAL — maquinaria de verdad en algunas canciones (2026-11-04)
 * ============================================================================
 * El usuario: «así como usamos el bass grind o el metal stab, me gustaría encajar alguna vez, en alguna cara, sonidos más
 * crudos de maquinaria de taller, prensa, astillero, locomotora… más salvaje»; «hormigonera, martillo eléctrico, taladro»;
 * «de vez en cuando una fuga de gas o unos cristales rotos»; «a ver si le hacemos sonar a máquina de verdad».
 *
 * Primero se hizo con los generadores del sintetizador de batería (prensa hidráulica, amoladora, tubo de vapor, motor…,
 * más taladro y cristales rotos nuevos en drum-synth-processor.js). El usuario: «no me suenan a máquinas». Desde la noche del
 * 11-04 suenan GRABACIONES de verdad (banco `taller`, 63 muestras de Freesound CC0 elegidas, cortadas y niveladas frente al
 * bombo; procedencia en assets/multisamples/taller-manifest.json y PROVENANCE.md). La síntesis queda de respaldo mientras
 * el banco carga o con el modo honesto, y para el traqueteo de la locomotora (una grabación de tren no va a tempo).
 *
 *   · CUÁNDO: una de cada dos canciones de industrial (por canción, sembrado: la misma canción, el mismo taller). Cada una
 *     elige UNA máquina de ritmo y UNA de textura, para que sea un color y no un catálogo. Calla en la intro (los 8 primeros
 *     compases), el break y el outro. La fuga de gas y los cristales rotos son sucesos: pocos, y los cristales abren el pico.
 *   · DÓNDE: las grabaciones, por PercusionDeMuestras.tocarBuffer al bus de batería (cada golpe ±40 cents y ±1,5 dB); la
 *     síntesis, por un nodo PROPIO del sintetizador de batería (no roba voces al bombo ni a la caja).
 *   · MÁQUINAS: de ritmo prensa, locomotora, astillero, forja, martillo eléctrico, mina, martinete, remachado, cuadrilla; de
 *     textura taller (amoladora), taladro, hormigonera, fundición, galería, obra; sucesos fuga de gas, cristales rotos (la
 *     voladura en la mina), derrumbes y, rara vez, un chirrido de freno. 63 grabaciones.
 *
 * Knobs: TALLER_DE_INDUSTRIAL = false (fuera) · TALLER_FORZAR = true (en todas las canciones) · TALLER_MAQUINAS = ['prensa',
 * 'taladro'] (elegir) · TALLER_GAIN (2 = de serie; era 0,8 y el usuario no apreciaba las máquinas; las grabaciones escalan con
 * TALLER_GAIN / 2). Diagnóstico: TallerDeIndustrial.estado(). Namespace único: window.TallerDeIndustrial.
 */
(function () {
  'use strict';
  const GENEROS = /^(industrial)$/;
  const SECCIONES_EN_SILENCIO = /^(break|outro)$/;
  const COMPASES_DE_INTRO_SIN_TALLER = 8;

  // Las muestras GRABADAS del banco `taller` (assets/multisamples/taller-manifest.json, Freesound CC0; 11-04 noche): la
  // síntesis no sonaba a máquina («me suenan mucho a máquinas» —no—). Nota MIDI de cada una y su nivel: el que la deja con
  // la energía de un golpe de bombo (golpes de ritmo ~2 dB por debajo; ráfagas y texturas largas, a la par). Los golpes
  // muy secos ya están a −1 dBFS de pico y no suben más (tope 1,2 del reproductor).
  const NOTA_DE_MUESTRA = {
    'prensa-1': 36, 'prensa-2': 37, 'prensa-3': 38, 'prensa-rapida': 39, 'yunque-1': 40, 'yunque-2': 41, forja: 42,
    'astillero-1': 43, 'astillero-2': 44, 'astillero-3': 45, plancha: 46, clavadora: 47, 'llave-de-impacto': 48, 'llave-carraca': 49,
    'martillo-neumatico-1': 50, 'martillo-neumatico-2': 51, 'taladro-1': 52, 'taladro-2': 53, 'amoladora-1': 54, 'amoladora-2': 55,
    'hormigonera-1': 56, 'hormigonera-2': 57, 'locomotora-1': 58, 'locomotora-2': 59, 'silbato-de-vapor': 60,
    'gas-1': 61, 'gas-2': 62, 'gas-3': 63, 'cristales-1': 64, 'cristales-2': 65, 'cristales-3': 66, 'chirrido-de-freno': 67, manivela: 68,
    // Segunda tanda (11-04 mañana, «gente trabajando a lo bestia: una fundición, un astillero, una mina»).
    'mina-pico-1': 69, 'mina-pico-2': 70, 'mina-pico-3': 71, 'mina-mazo-1': 72, 'mina-mazo-2': 73, 'mina-piedra': 74, 'mina-perforadora': 75,
    'mina-vagoneta': 76, 'martinete-vapor-1': 77, 'martinete-vapor-2': 78, 'martinete-pilotes-1': 79, 'martinete-pilotes-2': 80,
    'martinete-marino': 81, remachadora: 82, 'remache-1': 83, 'remache-2': 84, 'cuadrilla-clavo-1': 85, 'cuadrilla-clavo-2': 86,
    'cuadrilla-mazo': 87, 'cuadrilla-obra': 88, 'cuadrilla-nave': 89, 'fundicion-dron': 90, 'fundicion-fresadora': 91, 'chatarra-1': 92,
    'chatarra-2': 93, 'derrumbe-rocas': 94, 'derrumbe-roca': 95, explosion: 96, 'cadena-gorda': 97, grua: 98,
  };
  const NIVEL_DE_MUESTRA = {
    'prensa-1': 1.2, 'prensa-2': 1.2, 'prensa-3': 0.34, 'prensa-rapida': 0.92, 'yunque-1': 1.2, 'yunque-2': 0.7, forja: 1.2,
    'astillero-1': 0.79, 'astillero-2': 1.2, 'astillero-3': 1.19, plancha: 1.2, clavadora: 0.89, 'llave-de-impacto': 1.2, 'llave-carraca': 0.69,
    'martillo-neumatico-1': 1.03, 'martillo-neumatico-2': 1.03, 'taladro-1': 0.94, 'taladro-2': 0.94, 'amoladora-1': 0.71, 'amoladora-2': 1.2,
    'hormigonera-1': 0.53, 'hormigonera-2': 0.53, 'locomotora-1': 0.82, 'locomotora-2': 0.89, 'silbato-de-vapor': 0.47,
    'gas-1': 0.56, 'gas-2': 1.2, 'gas-3': 0.87, 'cristales-1': 1.2, 'cristales-2': 0.92, 'cristales-3': 1.2, 'chirrido-de-freno': 1.07, manivela: 1.06,
    'mina-pico-1': 1.2, 'mina-pico-2': 1.2, 'mina-pico-3': 1.2, 'mina-mazo-1': 1.2, 'mina-mazo-2': 1.2, 'mina-piedra': 1.2, 'mina-perforadora': 0.79,
    'mina-vagoneta': 0.6, 'martinete-vapor-1': 0.81, 'martinete-vapor-2': 0.71, 'martinete-pilotes-1': 1.15, 'martinete-pilotes-2': 1.2,
    'martinete-marino': 0.92, remachadora: 1.02, 'remache-1': 1.2, 'remache-2': 1.2, 'cuadrilla-clavo-1': 1.18, 'cuadrilla-clavo-2': 1.2,
    'cuadrilla-mazo': 1.2, 'cuadrilla-obra': 0.42, 'cuadrilla-nave': 0.42, 'fundicion-dron': 0.48, 'fundicion-fresadora': 0.51, 'chatarra-1': 1.2,
    'chatarra-2': 1.05, 'derrumbe-rocas': 0.93, 'derrumbe-roca': 0.91, explosion: 0.63, 'cadena-gorda': 0.48, grua: 0.74,
  };
  const BANCO = 'taller';

  // Las máquinas (patrones, sucesos y naves) viven en taller-maquinas.js desde el 11-05 (este archivo pasó de 800 líneas).
  const { golpe, MAQUINAS_DE_RITMO, MAQUINAS_DE_TEXTURA, SUCESOS, NAVES } = window.TallerDeIndustrialMaquinas;

  // ══ LAS MÁQUINAS FRASEAN Y ACOMPAÑAN (11-04 mañana) ════════════════════════════════════════════════════════════
  // El usuario: «haz que con los ruidos se compongan fraseos y acompañamiento». Hasta aquí cada máquina era un patrón
  // fijo de 16 pasos: ruido de fondo, no música. Ahora, encima del pulso de la máquina:
  //   · FRASE: un motivo de 3 golpes por canción (sembrado) con las grabaciones que tienen NOTA, en grados del acorde. Se
  //     dice en el compás 1 de cada frase de 4 (llamada), se contesta en el 2 (mismo ritmo, otro final), se calla en el 3
  //     y en el 4 cierra en la raíz con un REMATE: redoble de la máquina en las cuatro últimas semicorcheas. En el compás
  //     8 de la frase el remate es grande (con el martillo neumático). Groove: solo llamada y remate de 8; subida y pico:
  //     la frase entera.
  //   · ACOMPAÑAMIENTO: las texturas con nota (el motor de la hormigonera, el silbido del taladro, la plancha del taller)
  //     se AFINAN a la raíz o a la quinta de la frase que suena (autoComposerPhraseRoot), como un pedal de bajo.
  // Nota de cada grabación con nota clara (pico espectral medido, 11-04). Las demás se tocan sin afinar.
  const NOTA_PROPIA = {
    'yunque-1': 97.76, 'yunque-2': 70.57, plancha: 97.44, 'astillero-1': 42.32, 'astillero-2': 45.78, 'astillero-3': 39.36,
    'prensa-2': 57.52, 'prensa-3': 49.09, 'silbato-de-vapor': 66.47, 'hormigonera-2': 55.34, 'taladro-1': 89.13,
    'martillo-neumatico-1': 60.79, 'locomotora-2': 76.48, forja: 95.82, 'chirrido-de-freno': 89.19,
    'cuadrilla-clavo-1': 54.62, 'cuadrilla-clavo-2': 54.68, 'mina-mazo-1': 48.49, 'mina-mazo-2': 49.0, 'martinete-pilotes-1': 69.73,
    'martinete-marino': 62.8, 'fundicion-dron': 31.97, 'fundicion-fresadora': 49.74, grua: 42.68, 'mina-vagoneta': 66.95,
    'martinete-vapor-1': 30.8, 'martinete-vapor-2': 27.65, 'remache-2': 81.07,
  };
  // Por máquina de ritmo: con qué grabaciones se dice el motivo y con cuál se remata.
  const FRASEO = {
    prensa: { motivo: ['prensa-2', 'prensa-3'], remate: 'prensa-rapida' },
    locomotora: { motivo: ['astillero-1', 'plancha'], remate: 'llave-carraca' },
    astillero: { motivo: ['plancha', 'astillero-2'], remate: 'clavadora' },
    forja: { motivo: ['yunque-1', 'yunque-2'], remate: 'forja' },
    martilloElectrico: { motivo: ['llave-de-impacto', 'martillo-neumatico-1'], remate: 'clavadora' },
    mina: { motivo: ['mina-mazo-1', 'mina-mazo-2'], remate: 'mina-pico-1' },
    martinete: { motivo: ['martinete-pilotes-1', 'martinete-marino'], remate: 'remache-2' },
    remachado: { motivo: ['remache-2', 'cuadrilla-clavo-1'], remate: 'remache-1' },
    cuadrilla: { motivo: ['cuadrilla-clavo-1', 'cuadrilla-clavo-2'], remate: 'cuadrilla-mazo' },
  };
  // Por textura: qué grabación hace de pedal, en qué grado, cada cuántos compases y en qué paso.
  // LA BASE (11-04 noche, «un taladro es una base»): las texturas largas (≥ 1,8 s) ya no son un pedal que entra cada
  // dos o cuatro compases y se apaga: suenan CADA compás desde el uno, cortadas a un compás justo, sin hueco entre una
  // y otra. Pasan por la puerta (el patrón de la canción) y bombean con el bombo: el taladro es el bajo de la nave,
  // afinado a la raíz de la frase. La plancha del taller (0,6 s) no da para base y sigue de golpe afinado.
  const ACOMPANAMIENTO = {
    hormigonera: { muestra: 'hormigonera-2', grados: ['raiz', 'raiz', 'quinta', 'raiz'], cada: 1, paso: 0, cuanto: 0.6, base: true },
    // Una octava abajo (11-04 noche, «el taladro me gusta pero es demasiado agudo, doliente a los oídos»): su nota
    // propia está en Fa6 (~1,4 kHz) y como base sonaba un pitido. Abajo pesa más y suena a broca grande.
    taladro: { muestra: 'taladro-1', grados: ['raiz', 'raiz', 'quinta', 'raiz'], cada: 1, paso: 0, cuanto: 0.5, base: true, octava: -1 },
    taller: { muestra: 'plancha', grados: ['raiz', 'quinta', 'septima', 'quinta'], cada: 1, paso: 10, cuanto: 0.45 },
    fundicion: { muestra: 'fundicion-dron', grados: ['raiz', 'raiz', 'raiz', 'quinta'], cada: 1, paso: 0, cuanto: 0.7, base: true },
    galeria: { muestra: 'mina-vagoneta', grados: ['raiz', 'raiz', 'quinta', 'raiz'], cada: 1, paso: 0, cuanto: 0.6, base: true },
    obra: { muestra: 'grua', grados: ['raiz', 'raiz', 'quinta', 'raiz'], cada: 1, paso: 0, cuanto: 0.5, base: true },
  };
  const PASOS_DEL_MOTIVO = [3, 5, 7, 10, 11, 13, 15];
  const GRADOS_DEL_MOTIVO = ['raiz', 'tercera', 'quinta', 'septima', 'segunda'];

  /** Semitonos del grado sobre la raíz de la frase, con la escala viva (la segunda menor del frigio, la séptima menor…). */
  function semitonosDelGrado(grado) {
    const intervalos = typeof window.getAutoComposerScaleIntervals === 'function' ? window.getAutoComposerScaleIntervals(null) : null;
    const deLaEscala = (indice, porDefecto) => (Array.isArray(intervalos) && Number.isFinite(intervalos[indice]) ? intervalos[indice] : porDefecto);
    switch (grado) {
      case 'segunda': return deLaEscala(1, 2);
      case 'tercera': return deLaEscala(2, 3);
      case 'quinta': return 7;
      case 'septima': return deLaEscala(6, 10);
      default: return 0;
    }
  }

  /** Cents que llevan la grabación al grado pedido de la frase que suena (lo más cerca, ±6 semitonos); null sin nota. */
  function centsHaciaElGrado(muestra, grado, haciaAbajo = false) {
    const propia = NOTA_PROPIA[muestra];
    const estado = window.state || {};
    const raiz = Number(estado.autoComposerPhraseRoot != null ? estado.autoComposerPhraseRoot : estado.autoComposerMacroBaseRoot);
    if (!Number.isFinite(propia) || !Number.isFinite(raiz)) return null;
    const objetivo = raiz + semitonosDelGrado(grado);
    let distancia = (((objetivo - propia) % 12) + 12) % 12;
    if (distancia > (haciaAbajo ? 4 : 6)) distancia -= 12;   // el pedal baja hasta 8 semitonos: un motor más lento pesa más
    // Lo que ya es sub (el dron de la acería a 52 Hz, el martinete de vapor a 40) no baja más de 2: por debajo de ~45 Hz no se oye.
    if (propia < 40 && distancia < -2) distancia += 12;
    return distancia * 100;
  }

  /** El motivo de esta canción para la máquina de ritmo: 3 golpes { paso, muestra, grado }. */
  function motivoDeLaCancion(ritmo) {
    const fraseo = FRASEO[ritmo];
    if (!fraseo) return null;
    const dado = dadoDe(`motivo:${ritmo}`, 0);
    const pasos = PASOS_DEL_MOTIVO.slice();
    const elegidos = [];
    while (elegidos.length < 3) elegidos.push(pasos.splice(Math.floor(dado() * pasos.length), 1)[0]);
    elegidos.sort((a, b) => a - b);
    return elegidos.map((paso, indice) => ({
      paso,
      muestra: fraseo.motivo[Math.floor(dado() * fraseo.motivo.length)],
      grado: indice === 0 ? 'raiz' : GRADOS_DEL_MOTIVO[1 + Math.floor(dado() * (GRADOS_DEL_MOTIVO.length - 1))],
    }));
  }

  /** Golpes de frase y acompañamiento de este paso. `enLaFrase` = compás 0-7 desde que entró la sección. */
  function golpesDeFraseo(taller, paso, compas, enLaFrase, seccion) {
    const golpes = [];
    const fraseo = FRASEO[taller.ritmo];
    const motivo = motivoDeLaCancion(taller.ritmo);
    const plena = seccion === 'build' || seccion === 'peak' || seccion === 'drop';
    const enLaDeCuatro = enLaFrase % 4;
    if (motivo && fraseo) {
      for (const nota of motivo) {
        if (nota.paso !== paso) continue;
        const ultima = nota === motivo[motivo.length - 1];
        if (enLaDeCuatro === 0) golpes.push(golpe(nota.muestra, 0.75, null, nota.grado));
        // La respuesta: el mismo ritmo y otro final (la quinta: queda abierta, pide el cierre del compás 4).
        else if (enLaDeCuatro === 1 && plena) golpes.push(golpe(nota.muestra, 0.65, null, ultima ? 'quinta' : nota.grado));
      }
      // El remate: redoble de la máquina en las cuatro últimas semicorcheas del compás 4 (grande en el 8).
      const remateGrande = enLaFrase === 7;
      if (enLaDeCuatro === 3 && paso >= 12 && (plena || remateGrande)) {
        golpes.push(golpe(fraseo.remate, 0.5 + (paso - 12) * 0.12, null));
        if (paso === 15) golpes.push(golpe(fraseo.motivo[0], 0.8, null, 'raiz'));
        if (remateGrande && paso === 12) golpes.push(golpe('martillo-neumatico-2', 0.8, null));
      }
    }
    const acompanamiento = ACOMPANAMIENTO[taller.textura];
    if (acompanamiento && paso === acompanamiento.paso && compas % acompanamiento.cada === 0) {
      const grado = acompanamiento.grados[Math.floor(enLaFrase / acompanamiento.cada) % acompanamiento.grados.length];
      const pedal = golpe(acompanamiento.muestra, acompanamiento.cuanto, null, grado, true);
      // Un compás justo: la siguiente entra donde se corta esta (el corte lleva 12 ms de bajada: no hay chasquido).
      golpes.push(acompanamiento.base ? { ...pedal, duracion: 240 / (Number((window.state || {}).bpm) || 130), octava: acompanamiento.octava || 0 } : pedal);
    }
    return golpes;
  }

  let nodo = null;
  let gananciaDelTaller = null;
  let contextoDelNodo = null;
  let tallerGuardado = { clave: null, taller: null };
  let picoAbiertoConCristales = false;
  let marcha = { enMarcha: false, compasDeArranque: -1 };   // ¿está el motor en marcha? y en qué compás arrancó
  let frase = { seccion: null, compasDeEntrada: 0 };   // dónde entró la sección: la frase se cuenta desde ahí
  const diagnostico = { golpes: 0, porGenerador: {}, conMuestras: false, ultimosAfinados: [], ultimoMotivoDeSilencio: null };

  function normalizar(texto) { return String(texto || '').toLowerCase(); }
  function cancionActual() { return Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0)); }
  function dadoDe(sal, compas) {
    const genero = normalizar((window.state || {}).autoComposerGenre);
    return window.Semillas && typeof window.Semillas.azar === 'function'
      ? window.Semillas.azar(genero, cancionActual(), `taller:${sal}:${compas}`) : Math.random;
  }

  // Las caras del género Taller llevan `delTaller: true` (y su nave, si la tienen) en recetas-y-paletas-data.js.
  function recetaViva() { return (window.state || {}).autoComposerSongRecipe || {}; }
  function esLaCaraDelTaller() { return recetaViva().delTaller === true || normalizar(recetaViva().name) === 'taller'; }
  /** ¿Es Taller el ALMA de una mezcla sobre otro género? (2026-11-05: techno + Taller al 35 % sonaba sin una sola
   *  máquina, porque el taller solo miraba el primario). El estado guarda el tronco y la marca del virtual
   *  (SegundoGenero, set-auto-composer-genre.js); un industrial a secas de alma no trae la nave. */
  function tallerEnElAlma() {
    const estado = window.state || {};
    return normalizar(estado.autoComposerSecondaryGenre) === 'industrial' && estado.autoComposerSecondaryVirtual === 'taller'
      && normalizar(estado.autoComposerGenre) !== 'industrial' && (Number(estado.autoComposerGenreBlend) || 0) > 0;
  }
  /** Peso de la nave de alma: lo que el reparto da al alma (0-1, máximo en el centro) a la potencia 1,5. Al 5 %, −30 dB;
   *  al 15 %, −16; al 35 %, 0,59 (−4,6 dB); al 50 %, entera. (2026-11-12, medido en techno, franja 2-6 kHz frente al mismo
   *  techno sin taller: 5 % +1,7 dB —asoma—, 15 % +12 dB. Al cuadrado el 5 % no se notaba; lineal, el taladro llena la
   *  franja de un techno que ahí casi no tiene nada.) */
  function pesoDeLaNaveEnLaMezcla() {
    const reparto = tallerEnElAlma() ? window.RepartoDePapeles?.actual?.() : null;
    const cantidad = reparto && reparto.activo && Number.isFinite(Number(reparto.cantidadDeAlma)) ? Math.max(0, Math.min(1, Number(reparto.cantidadDeAlma))) : (tallerEnElAlma() ? 0.6 : 1);
    return tallerEnElAlma() ? Math.pow(cantidad, 1.5) : cantidad;
  }
  /** Volumen del taller: +2 dB en su cara (allí manda), a la par en las demás, y lo que le toque de alma en una mezcla. */
  // EL PESO DE LA MEZCLA, DESPUÉS DE LA SATURACIÓN (2026-11-12, el usuario: «con taller, aunque lo ponga un 3 % o un 5 %,
  // se come casi todo»). El peso de alma se multiplicaba en cada golpe, ANTES de la cadena (tanh a 6 y compresor 5:1 desde
  // −22 dB), que devuelve casi el mismo nivel le entre lo que le entre: techno + taller al 5 % subía 2-6 kHz 18 dB.
  // Ahora el golpe entra con el nivel de su cara (la saturación suena igual) y el peso escala la SALIDA de la cadena.
  function gananciaDelTallerAhora() {
    const knob = Number(window.TALLER_GAIN);
    const base = Number.isFinite(knob) ? Math.max(0, knob) : 2;
    return base * (esLaCaraDelTaller() ? REFUERZO_EN_SU_CARA : 1);
  }
  function ajustarLaSalidaALaMezcla(tiempo) {
    if (!cadena) return;
    const peso = pesoDeLaNaveEnLaMezcla();
    const cuando = Number.isFinite(Number(tiempo)) ? Number(tiempo) : cadena.contexto.currentTime;
    try {
      cadena.salida.gain.setTargetAtTime(SALIDA_DE_LA_CADENA * peso, cuando, 0.05);
      if (cadena.canto && cadena.canto.salida) cadena.canto.salida.gain.setTargetAtTime(peso, cuando, 0.05);
    } catch (error) { window.RedDeFallos?.avisar(error, 'TallerDeIndustrial: peso de la mezcla'); }
  }

  /** El taller de ESTA canción: { ritmo, textura } o null. */
  function tallerDeLaCancion() {
    const estado = window.state || {};
    const genero = normalizar(estado.autoComposerGenre);
    const comoAlma = tallerEnElAlma();
    if (window.TALLER_DE_INDUSTRIAL === false || (!GENEROS.test(genero) && !comoAlma)) return null;
    const clave = `${genero}:${cancionActual()}:${esLaCaraDelTaller()}:${comoAlma}:${window.TALLER_FORZAR === true}:${JSON.stringify(window.TALLER_MAQUINAS || null)}`;
    if (tallerGuardado.clave === clave) return tallerGuardado.taller;
    let taller = null;
    const elegidas = Array.isArray(window.TALLER_MAQUINAS) ? window.TALLER_MAQUINAS : null;
    if (elegidas) {
      taller = { ritmo: elegidas.find((m) => MAQUINAS_DE_RITMO[m]) || null, textura: elegidas.find((m) => MAQUINAS_DE_TEXTURA[m]) || null };
    } else {
      const dado = dadoDe('eleccion', 0);
      // LA CARA «TALLER» (11-04 noche): el taller tiene cara propia en industrial y en ella suena siempre; en las otras
      // cinco es invitado de una canción de cada tres (antes 2/3 de todo industrial: la nave tapaba a las demás caras).
      // Taller de alma suena siempre: es lo que el oyente ha pedido mezclar (como su cara en el género propio).
      if (window.TALLER_FORZAR === true || esLaCaraDelTaller() || comoAlma || dado() < PARTE_DE_CANCIONES_CON_TALLER) {
        // Primero la NAVE (la de la cara, o una al azar) y dentro de ella sus máquinas: ver «NAVES CON SENTIDO».
        const nombresDeNave = Object.keys(NAVES);
        const naveDeLaCara = NAVES[recetaViva().nave] ? recetaViva().nave : null;
        const nave = naveDeLaCara || nombresDeNave[Math.floor(dado() * nombresDeNave.length)];
        const { ritmos, texturas } = NAVES[nave];
        taller = { nave, ritmo: ritmos[Math.floor(dado() * ritmos.length)], textura: texturas[Math.floor(dado() * texturas.length)] };
      }
    }
    // La segunda máquina del pico: otra de ritmo, distinta de la primera, fija por canción (su propio dado, para que
    // elegirla no cambie qué taller le tocaba a cada canción). Si su nave tiene otra, esa; si no (la mina tiene una
    // sola cuadrilla), cualquiera.
    if (taller && taller.ritmo && !taller.ritmoDelPico) {
      const deSuNave = taller.nave ? NAVES[taller.nave].ritmos.filter((maquina) => maquina !== taller.ritmo) : [];
      const otras = deSuNave.length ? deSuNave : Object.keys(MAQUINAS_DE_RITMO).filter((maquina) => maquina !== taller.ritmo);
      taller = { ...taller, ritmoDelPico: otras[Math.floor(dadoDe('ritmo-del-pico', 0)() * otras.length)] };
    }
    tallerGuardado = { clave, taller };
    return taller;
  }

  // «Las máquinas son un poco flojas; deberían ser más ruido, más potentes, más salvajes» (usuario, 11-04 mañana). Una
  // grabación limpia de una prensa a un metro suena a documental, no a fábrica en un club: todo el taller pasa por SU cadena
  // — saturación (tanh, sobremuestreada), grave de cuerpo y presencia de metal, compresor que aplasta la cola contra el
  // golpe (la nave que retumba) — en paralelo con el seco, que conserva el ataque. Medida contra el bus de batería.
  const SATURACION = 6;   // 3,5 → 6 (11-04 noche, «más hard techno o gabber»): el taller rompe como el bombo
  const SECO = 0.35;
  const SALIDA_DE_LA_CADENA = 1.1;   // 1,3 → 1,1 con la saturación a 6 (más densa: el taller quedaba a 1,5 dB de la batería); con 1,6 el taller igualaba a toda la batería y el lazo del máster bajaba la canción entera (0,80)
  let cadena = null;

  // ══ MÁS MÚSICA, MÁS MÁQUINA (11-04 noche) ══════════════════════════════════════════════════════════════════════
  // El usuario: «los nuevos sonidos los tenemos que hacer encajar mejor, que suenen más musicales, industriales, más
  // mecánicos». Las grabaciones caían como caen en la nave: cada golpe distinto (±40 cents y ±1,5 dB a propósito), con
  // su cola entera y con golpes sueltos al azar. Eso es documental, no música. Cuatro cambios:
  //   · RESONANCIA AFINADA: dos filtros peine (raíz y quinta de la frase, 110-208 Hz) antes de la saturación. Todo el
  //     ruido —el pico, el remache, la chatarra— hace sonar la nota de la canción, como una chapa que vibra en su tono.
  //   · CORTE A TEMPO: cada golpe de ritmo se corta a dos semicorcheas (los pesados a cuatro): la máquina cae a tempo y
  //     no deja la nave sonando debajo del siguiente.
  //   · PUERTA: las texturas y los pedales pasan por una puerta a semicorcheas con un patrón por canción. Una hormigonera
  //     de tres segundos se vuelve un motor que bombea a tempo.
  //   · SIN AZAR POR GOLPE: el mismo golpe suena igual cada vez y los golpes «de vez en cuando» se deciden una vez por
  //     canción en un bucle de dos compases. Lo que varía son la frase, el remate y los sucesos.
  const REALIMENTACION_DEL_PEINE = 0.88;   // ~0,35 s de anillo a 150 Hz: chapa que vibra, no campana
  const MEZCLA_DEL_PEINE = 0.1;            // por peine; a resonancia la ganancia del peine es 1/(1−0,88) ≈ 8
  const PUERTA_CERRADA = 0.12;
  const CORTE_DE_LAS_TEXTURAS = 3000;   // Hz: por encima vive la aguja del taladro y la amoladora
  const PATRONES_DE_PUERTA = [
    [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],   // corcheas: el motor de dos tiempos
    [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],   // 3-3-2: la biela
    [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0],   // galope de la cinta
    [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],   // bombeo a negras
  ];
  // ══ EL PICO ES LA NAVE ENTERA (11-04 noche, tras «mucho mejor» → «continúa») ═══════════════════════════════════
  //   · SEGUNDA MÁQUINA EN EL PICO: el pico sonaba igual que el groove con más batería. Ahora entra otra máquina de
  //     ritmo de la canción, más baja y en su sitio, contestando a la primera: el clímax es la nave a pleno turno.
  //   · LA PUERTA AL DOBLE EN LA SUBIDA: en el build el patrón de la puerta corre a semicorcheas dobles (el mismo
  //     dibujo dos veces por compás): el motor se acelera hacia el pico, como un redoble de la máquina.
  // ══ LA NAVE ABRE LA CANCIÓN (11-05, «dales» a: naves con sentido —en taller-maquinas.js—, intro de la nave y caras) ═
  //   · LA NAVE ABRE LA CANCIÓN: en el género Taller la intro no calla. El motor arranca en el compás 0 y la máquina
  //     de ritmo suena sola, con la base, sin frase ni sucesos; la batería entra después, con la forma. La fábrica se
  //     despierta antes que el club. (En industrial el invitado sigue esperando los 8 compases de intro.)
  const PARTE_DE_CANCIONES_CON_TALLER = 1 / 3;
  // ══ LA MINA TOCA LOS TAMBORES Y EL YUNQUE CANTA (11-05, «3 y 2») ════════════════════════════════════════════════
  //   · TOMS RITUALES (cara galería de mina, `tomsRituales`): una procesión de toms graves —la cuadrilla que baja al
  //     pozo—. Groove: los apoyos; subida y pico: el ciclo entero; en el compás 8 de cada frase, el redoble que sube de
  //     grave a agudo hacia el uno. Por el canal de la caja (fader, mute e inserts suyos), como el break de roots.
  //   · EL YUNQUE DOBLA LA MELODÍA (todo el género Taller): cada nota de la voz que dice la frase la repite una grabación con nota
  //     —el yunque, la plancha— afinada a esa nota en SU octava (±6 semitones: transportarla dos octavas la volvería
  //     papilla). Es el doblaje de una celesta, pero de metal de fragua: la melodía la «toca» la nave. En el groove
  //     solo las notas con cuerpo; en la subida y el pico, todas; las tenidas de la cama, nunca. Ni intro ni break.
  const TOMS_DE_LA_GALERIA = {
    0: { tom: 'low', fuerza: 1.0 }, 3: { tom: 'low', fuerza: 0.6, soloEnLoAlto: true }, 6: { tom: 'low', fuerza: 0.8 },
    8: { tom: 'mid', fuerza: 0.75, soloEnLoAlto: true }, 10: { tom: 'low', fuerza: 0.9 }, 13: { tom: 'mid', fuerza: 0.6, soloEnLoAlto: true },
    14: { tom: 'high', fuerza: 0.7 },
  };
  const ALTURAS_DEL_REDOBLE = ['low', 'mid', 'high'];
  const YUNQUE_DE_LA_NAVE = { fundicion: 'yunque-1', obra: 'yunque-1', 'taller-mecanico': 'plancha', astillero: 'plancha', mina: 'yunque-2', ferrocarril: 'yunque-2' };
  const NIVEL_DEL_YUNQUE = 0.45;   // fuera de su cara; en la cara «taller», siempre
  const REFUERZO_EN_SU_CARA = 1.26;              // +2 dB
  const NIVEL_DE_LA_SEGUNDA_MAQUINA = 0.6;
  const CICLO_DE_LA_SEGUNDA_MAQUINA = 12;   // semicorcheas: 3 contra 4, se realinea cada 3 compases   // ~−4,5 dB: contesta, no pisa a la primera ni sube el lazo del máster
  // ══ EL CANTO DE LA NAVE (11-04 noche, «música hecha por las máquinas, pero estremecedora y hermosa a la vez») ═══
  // En el break y en el final el taller callaba: la máquina se paraba y no quedaba nada. Ahora, parada la nave, el aire
  // que se escapa de las tuberías CANTA: el soplido del gas pasa solo por cuatro resonadores afinados al acorde (raíz
  // abajo; tercera de la escala, quinta y octava arriba), con mucha realimentación, y lo que sale es un coro de metal —
  // el ruido convertido en nota—, abierto en estéreo y con un eco largo, que sigue la raíz de la frase deslizándose.
  // Va al bus de música, no al de batería: es armonía. Entra suave (un soplido cada dos compases) y no lleva bombeo
  // ni puerta: es lo único que respira libre en toda la canción.
  const INTERVALOS_DEL_CANTO = [0, 'tercera', 19, 24];   // la tercera sale de la escala viva (menor en frigio/eólico)
  const PANORAMA_DEL_CANTO = [0, -0.45, 0.45, 0.1];
  const REALIMENTACION_DEL_CANTO = 0.985;   // ~2 s de anillo a 220 Hz: nota tenida, no golpe
  const ENTRADA_DEL_CANTO = 1;   // medido 11-04: con 0,02 el canto salía a −61 dB (el gas es aire, poca energía en los armónicos); con 1, ~−26 dB medio y picos a −12 frente a la música a −14
  const ECO_DEL_CANTO = { izquierda: 0.43, derecha: 0.61, vuelta: 0.45 };
  // ══ LA NAVE: ARRANQUE, SITIO Y BOMBEO (11-04 noche, «va mejor, ¿algo más?» → «ok» a estos tres) ═══════════════
  //   · ARRANQUE Y PARADA: las máquinas ya no entran de golpe. En su primer compás (tras la intro o tras un break) el
  //     motor de la textura coge vueltas (tono de −15 semitonos a 0 en un compás) y los golpes suben con él; al entrar
  //     en un break o en el final, el motor se para frenando dos octavas.
  //   · SITIO: cada máquina tiene su sitio en la nave (paneo). La prensa y el martinete en el centro; los dos hombres de
  //     la cuadrilla, uno a cada lado, contestándose; remaches y picos repartidos. El taller era mono.
  //   · BOMBEO: las texturas y los pedales se agachan con cada bombo (−10 dB, 40 ms y vuelve), como en el EBM: el
  //     taller y la batería respiran juntos en vez de ser dos capas.
  const PANORAMA = {
    'yunque-1': -0.35, 'yunque-2': 0.35, forja: 0.15, 'astillero-1': -0.4, 'astillero-2': 0.4, plancha: 0.25,
    clavadora: -0.5, 'llave-carraca': 0.5, 'llave-de-impacto': -0.4, 'martillo-neumatico-1': 0.35, 'martillo-neumatico-2': 0.35,
    'prensa-2': -0.2, 'prensa-rapida': 0.3, 'silbato-de-vapor': -0.4, 'gas-1': -0.6, 'gas-2': 0.6, 'cristales-2': 0.5,
    'cristales-3': -0.5, 'chirrido-de-freno': 0.4, 'mina-pico-1': -0.5, 'mina-pico-2': 0.45, 'mina-pico-3': -0.15,
    'mina-piedra': 0.3, 'martinete-pilotes-1': -0.3, 'martinete-pilotes-2': 0.3, remachadora: 0.5, 'remache-1': -0.5,
    'remache-2': 0.35, 'cuadrilla-clavo-1': -0.55, 'cuadrilla-clavo-2': 0.55, 'cuadrilla-mazo': 0.2, 'chatarra-1': -0.4,
    'chatarra-2': 0.4, 'cadena-gorda': -0.3,
  };
  const BOMBEO_HONDO = 0.32;                 // −10 dB en el bombo
  const SEMITONOS_DEL_ARRANQUE = -15;
  const SEMITONOS_DE_LA_PARADA = -24;
  // El motor que arranca y se para: el de la textura de la canción (sin textura, la amoladora).
  const MOTOR_DE_LA_TEXTURA = {
    hormigonera: 'hormigonera-1', taller: 'amoladora-1', taladro: 'taladro-1', fundicion: 'fundicion-fresadora',
    galeria: 'mina-perforadora', obra: 'cuadrilla-nave',
  };
  // Pasos a los que se corta cada golpe de ritmo (por defecto 2): los que pesan respiran más.
  const PASOS_DE_CORTE = {
    'prensa-1': 4, 'prensa-3': 4, 'martinete-vapor-1': 4, 'martinete-vapor-2': 4, 'martillo-neumatico-1': 4,
    'martillo-neumatico-2': 4, 'locomotora-1': 4, 'locomotora-2': 4, 'mina-mazo-1': 3, 'mina-mazo-2': 3,
  };

  function curvaDeSaturacion(fuerza) {
    const muestras = 2048; const curva = new Float32Array(muestras); const normal = Math.tanh(fuerza);
    for (let indice = 0; indice < muestras; indice += 1) { const x = (indice / (muestras - 1)) * 2 - 1; curva[indice] = Math.tanh(fuerza * x) / normal; }
    return curva;
  }

  /** La cadena del taller en este contexto: { entrada } (lo de la salida va al bus de batería). */
  function cadenaLista() {
    const contexto = window.audioCtx;
    if (!contexto) return null;
    if (cadena && cadena.contexto === contexto) return cadena;
    try {
      const entrada = contexto.createGain();
      const sucio = contexto.createWaveShaper(); sucio.curve = curvaDeSaturacion(SATURACION); sucio.oversample = '4x';
      const cuerpo = contexto.createBiquadFilter(); cuerpo.type = 'lowshelf'; cuerpo.frequency.value = 110; cuerpo.gain.value = 5;
      const metal = contexto.createBiquadFilter(); metal.type = 'peaking'; metal.frequency.value = 2600; metal.Q.value = 0.8; metal.gain.value = 3;
      const aplastar = contexto.createDynamicsCompressor();
      aplastar.threshold.value = -22; aplastar.knee.value = 6; aplastar.ratio.value = 5; aplastar.attack.value = 0.006; aplastar.release.value = 0.16;
      const seco = contexto.createGain(); seco.gain.value = SECO;
      const salida = contexto.createGain(); salida.gain.value = SALIDA_DE_LA_CADENA;
      entrada.connect(sucio); sucio.connect(cuerpo); cuerpo.connect(metal); metal.connect(aplastar); aplastar.connect(salida);
      entrada.connect(seco); seco.connect(salida);
      // Los dos peines (raíz y quinta) van a la rama sucia: el anillo se satura con el golpe, como el metal de verdad.
      const peines = [0, 7].map(() => {
        // Paso bajo de UN polo (IIR) y no un biquad: el biquad de Chrome tiene Q en dB y una joroba de ganancia > 1 junto
        // al corte; dentro de un lazo con realimentación eso se embala y el lazo acaba en NaN, que se come el bus de
        // batería entero (medido 11-04: la batería muda a los 10 s). Un polo nunca pasa de ganancia 1.
        const polo = Math.exp(-2 * Math.PI * 3200 / contexto.sampleRate);
        const lazo = window.LazoCorto.crear(contexto, { segundos: 1 / 130, realimentacion: REALIMENTACION_DEL_PEINE, b: [1 - polo], a: [1, -polo], toma: 'retardo' });
        const mezcla = contexto.createGain(); mezcla.gain.value = MEZCLA_DEL_PEINE;
        entrada.connect(lazo.entrada); lazo.salida.connect(mezcla); mezcla.connect(sucio);
        return lazo;
      });
      const bombeo = contexto.createGain(); bombeo.connect(entrada);
      // LAS TEXTURAS SIN AGUJA (11-04 noche, «el taladro… menos doliente a los oídos»): taladro, amoladora y fresadora
      // tienen su chillido entre 3 y 8 kHz, y la cadena aún les sube presencia a 2,6 kHz y las satura. Antes de
      // entrar, un paso bajo (fuera de todo lazo: aquí un biquad es seguro) les quita la aguja y les deja el cuerpo.
      const suavizar = contexto.createBiquadFilter(); suavizar.type = 'lowpass'; suavizar.frequency.value = CORTE_DE_LAS_TEXTURAS; suavizar.Q.value = 0.5;
      suavizar.connect(bombeo);
      const puerta = contexto.createGain(); puerta.connect(suavizar);
      const destino = typeof window.busDelContexto === 'function'
        ? window.busDelContexto(contexto, window.drumsBus, window.masterBus) : (window.drumsBus || contexto.destination);
      salida.connect(destino);
      cadena = { contexto, entrada, salida, peines, puerta, bombeo, paneos: new Map(), raizDeLosPeines: null, canto: cantoDeLaNave(contexto) };
      salida.gain.value = SALIDA_DE_LA_CADENA * pesoDeLaNaveEnLaMezcla();   // nace con el peso de la mezcla, no al primer compás
      if (cadena.canto && cadena.canto.salida) cadena.canto.salida.gain.value = pesoDeLaNaveEnLaMezcla();
      return cadena;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'TallerDeIndustrial: la cadena del taller');
      cadena = null;
      return null;
    }
  }

  /** Los resonadores del canto (break y final): { entrada, resonadores, raiz }. Ver «EL CANTO DE LA NAVE». */
  function cantoDeLaNave(contexto) {
    const entrada = contexto.createGain(); entrada.gain.value = ENTRADA_DEL_CANTO;
    const salida = contexto.createGain(); salida.gain.value = 1;
    // Mismo cuidado que en los peines: amortiguador de UN polo dentro del lazo (un biquad se embala y da NaN).
    const poloDelCanto = Math.exp(-2 * Math.PI * 2400 / contexto.sampleRate);
    const unPolo = (hz) => { const polo = Math.exp(-2 * Math.PI * hz / contexto.sampleRate); return contexto.createIIRFilter([1 - polo], [1, -polo]); };
    const resonadores = INTERVALOS_DEL_CANTO.map((intervalo, indice) => {
      const lazo = window.LazoCorto.crear(contexto, { segundos: 1 / 220, realimentacion: REALIMENTACION_DEL_CANTO, b: [1 - poloDelCanto], a: [1, -poloDelCanto], toma: 'filtro' });
      const sitio = contexto.createStereoPanner(); sitio.pan.value = PANORAMA_DEL_CANTO[indice];
      entrada.connect(lazo.entrada); lazo.salida.connect(sitio); sitio.connect(salida);
      return lazo;
    });
    // El eco: dos retardos largos cruzados (izquierda ↔ derecha) con un polo que oscurece cada vuelta: la nave vacía.
    const fusion = contexto.createChannelSplitter(2); const union = contexto.createChannelMerger(2);
    const ecoIzquierdo = contexto.createDelay(1); ecoIzquierdo.delayTime.value = ECO_DEL_CANTO.izquierda;
    const ecoDerecho = contexto.createDelay(1); ecoDerecho.delayTime.value = ECO_DEL_CANTO.derecha;
    const vueltaIzquierda = contexto.createGain(); vueltaIzquierda.gain.value = ECO_DEL_CANTO.vuelta;
    const vueltaDerecha = contexto.createGain(); vueltaDerecha.gain.value = ECO_DEL_CANTO.vuelta;
    const oscuroIzquierdo = unPolo(1800); const oscuroDerecho = unPolo(1800);
    salida.connect(fusion);
    fusion.connect(ecoIzquierdo, 0); fusion.connect(ecoDerecho, 1);
    ecoIzquierdo.connect(oscuroIzquierdo); oscuroIzquierdo.connect(vueltaIzquierda); vueltaIzquierda.connect(ecoDerecho);
    ecoDerecho.connect(oscuroDerecho); oscuroDerecho.connect(vueltaDerecha); vueltaDerecha.connect(ecoIzquierdo);
    oscuroIzquierdo.connect(union, 0, 0); oscuroDerecho.connect(union, 0, 1);
    const destino = typeof window.busDelContexto === 'function'
      ? window.busDelContexto(contexto, window.musicBus, window.masterBus) : (window.musicBus || contexto.destination);
    salida.connect(destino); union.connect(destino);
    return { entrada, salida, resonadores, raiz: null };
  }

  /** Lleva el canto al acorde de la frase que suena, deslizándose (un tiempo de portamento: la nave cambia de nota). */
  function afinarElCanto(canto, tiempo) {
    const estado = window.state || {};
    const raiz = Number(estado.autoComposerPhraseRoot != null ? estado.autoComposerPhraseRoot : estado.autoComposerMacroBaseRoot);
    if (!canto || !Number.isFinite(raiz) || canto.raiz === raiz) return;
    canto.raiz = raiz;
    const midiDeLaRaiz = 45 + ((((Math.round(raiz) - 45) % 12) + 12) % 12);   // La2..Sol#3
    INTERVALOS_DEL_CANTO.forEach((intervalo, indice) => {
      const semitonos = intervalo === 'tercera' ? 12 + semitonosDelGrado('tercera') : intervalo;
      const hz = 440 * Math.pow(2, (midiDeLaRaiz + semitonos - 69) / 12);
      canto.resonadores[indice].delayTime.setTargetAtTime(1 / hz, tiempo, 0.12);
    });
  }

  /** La entrada de la cadena en el sitio de la nave de esta muestra (un panoramizador por sitio, creado una vez). */
  function entradaEnSuSitio(cadenaDelTaller, muestra) {
    const sitio = PANORAMA[muestra] || 0;
    if (!sitio) return cadenaDelTaller.entrada;
    let paneo = cadenaDelTaller.paneos.get(sitio);
    if (!paneo) {
      try {
        paneo = cadenaDelTaller.contexto.createStereoPanner(); paneo.pan.value = sitio; paneo.connect(cadenaDelTaller.entrada);
        cadenaDelTaller.paneos.set(sitio, paneo);
      } catch (error) { window.RedDeFallos?.avisar(error, 'TallerDeIndustrial: el sitio de la máquina'); return cadenaDelTaller.entrada; }
    }
    return paneo;
  }

  function motorDe(taller) { return MOTOR_DE_LA_TEXTURA[taller.textura] || 'amoladora-2'; }

  /** Cada bombo (trigger-kick.js): las texturas se agachan y vuelven. */
  function alBombo(tiempo) {
    if (!cadena || !cadena.bombeo || cadena.contexto !== window.audioCtx || !Number.isFinite(Number(tiempo))) return;
    const cuando = Math.max(cadena.contexto.currentTime, Number(tiempo));
    diagnostico.bombos = (diagnostico.bombos || 0) + 1;
    cadena.bombeo.gain.setTargetAtTime(BOMBEO_HONDO, cuando, 0.004);
    cadena.bombeo.gain.setTargetAtTime(1, cuando + 0.04, 0.09);
  }

  /** Lleva los peines a la raíz y la quinta de la frase que suena, en la octava de 110-208 Hz. */
  function afinarLosPeines(cadenaDelTaller, tiempo) {
    const estado = window.state || {};
    const raiz = Number(estado.autoComposerPhraseRoot != null ? estado.autoComposerPhraseRoot : estado.autoComposerMacroBaseRoot);
    if (!Number.isFinite(raiz) || cadenaDelTaller.raizDeLosPeines === raiz) return;
    cadenaDelTaller.raizDeLosPeines = raiz;
    const midiDeLaRaiz = 45 + ((((Math.round(raiz) - 45) % 12) + 12) % 12);   // La2..Sol#3
    [0, 7].forEach((intervalo, indice) => {
      const hz = 440 * Math.pow(2, (midiDeLaRaiz + intervalo - 69) / 12);
      cadenaDelTaller.peines[indice].delayTime.setTargetAtTime(1 / hz, tiempo, 0.01);
    });
  }

  /** La puerta de las texturas en este paso, con el patrón de la canción. */
  function moverLaPuerta(cadenaDelTaller, paso, tiempo, abiertaPorUnAtaque, alDoble) {
    const patron = PATRONES_DE_PUERTA[Math.floor(dadoDe('puerta', 0)() * PATRONES_DE_PUERTA.length)];
    const pasoDelPatron = alDoble ? (paso * 2) % patron.length : paso % patron.length;
    const abierta = abiertaPorUnAtaque || patron[pasoDelPatron];
    cadenaDelTaller.puerta.gain.setTargetAtTime(abierta ? 1 : PUERTA_CERRADA, tiempo, 0.004);
  }

  /** El nodo propio, creado cuando el módulo del sintetizador de batería ya está en el contexto. */
  function nodoListo() {
    const contexto = window.audioCtx;
    if (!contexto) return null;
    // NUNCA EN UN RENDER OFFLINE (2026-11-04, radio en el móvil: «FALLO EN EL MOTOR · el nodo del taller: Failed to
    // construct 'AudioWorkletNode'»). drumSynthWorkletReady dice que el módulo está en el contexto del DIRECTO, no en
    // el OfflineAudioContext de cada trozo de radio: el nodo fallaba en cada trozo y saltaba el aviso. Y cargar el
    // módulo en cada trozo sería peor: Chrome no libera un contexto con un worklet (la fuga de 2ff2eec51). En la
    // radio el taller suena por sus grabaciones; la síntesis solo cubría el rato antes de que llegue el banco.
    if (typeof contexto.startRendering === 'function') return null;
    const moduloCargado = typeof drumSynthWorkletReady !== 'undefined' && drumSynthWorkletReady;   // eslint-disable-line no-undef
    if (!moduloCargado) return null;
    if (nodo && contextoDelNodo === contexto) return nodo;
    const cadenaDelTaller = cadenaLista();
    if (!cadenaDelTaller) return null;
    try {
      nodo = new AudioWorkletNode(contexto, 'drum-synth-processor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      nodo.port.postMessage({ type: 'setMaxVoices', value: 6 });
      gananciaDelTaller = contexto.createGain();
      nodo.connect(gananciaDelTaller);
      gananciaDelTaller.connect(cadenaDelTaller.entrada);
      contextoDelNodo = contexto;
      return nodo;
    } catch (error) {
      window.RedDeFallos?.avisar(error, 'TallerDeIndustrial: el nodo del taller');
      nodo = null;
      return null;
    }
  }

  /** ¿Está el banco grabado? Si no, se pide (una precarga en vuelo cada vez, como la mano del alma) y suena la síntesis. */
  function bancoListo() {
    if (typeof window.isBankCached !== 'function') return false;
    if (typeof window.honestModeBlocksRealSamples === 'function' && window.honestModeBlocksRealSamples()) return false;
    if (window.isBankCached(BANCO)) return true;
    const enVuelo = (typeof window.precargasDeBancosActivas === 'function') ? window.precargasDeBancosActivas() : 0;
    if (enVuelo === 0 && typeof window.preloadInstrumentBanks === 'function') {
      try { const promesa = window.preloadInstrumentBanks([BANCO]); if (promesa && promesa.catch) promesa.catch(() => {}); } catch (error) { window.RedDeFallos?.avisar(error, 'TallerDeIndustrial: precargar el banco del taller'); }
    }
    return false;
  }

  function contar(nombre) {
    diagnostico.golpes += 1;
    diagnostico.porGenerador[nombre] = (diagnostico.porGenerador[nombre] || 0) + 1;
  }

  /** Un golpe: la grabación si el banco está; si no, su síntesis de respaldo (o nada, si la máquina solo existe grabada). */
  function tocar({ muestra, cuanto, sintesis, grado, pedal, tipo, arranque, detuneFinal, rampa, duracion, octava }, tiempo, conMuestras, ganancia) {
    if (conMuestras && muestra && window.PercusionDeMuestras && typeof window.PercusionDeMuestras.tocarBuffer === 'function') {
      // Sin azar por golpe (antes ±40 cents y ±1,5 dB): una máquina cae igual cada vez. Ver «MÁS MÚSICA, MÁS MÁQUINA».
      const afinado = grado ? centsHaciaElGrado(muestra, grado, pedal) : null;
      // En el compás de arranque los golpes suben con el motor: graves y flojos al principio, a su sitio al final.
      const desafinado = (afinado != null ? afinado : 0) + (arranque ? arranque.cents : 0) + (Number(octava) || 0) * 1200;
      if (afinado != null) {
        diagnostico.ultimosAfinados.push({ muestra, grado, cents: Math.round(afinado), raiz: (window.state || {}).autoComposerPhraseRoot });
        if (diagnostico.ultimosAfinados.length > 16) diagnostico.ultimosAfinados.shift();
      }
      const nivel = NIVEL_DE_MUESTRA[muestra] * cuanto * (ganancia / 2) * (arranque ? arranque.nivel : 1);
      const cadenaDelTaller = cadenaLista();
      const destino = cadenaDelTaller && (tipo === 'canto' ? cadenaDelTaller.canto.entrada
        : tipo === 'textura' ? cadenaDelTaller.puerta : entradaEnSuSitio(cadenaDelTaller, muestra));
      const bpm = Number((window.state || {}).bpm) || 130;
      const corte = tipo === 'ritmo' ? (PASOS_DE_CORTE[muestra] || 2) * (15 / bpm) : (Number(duracion) || 0);
      window.PercusionDeMuestras.tocarBuffer(BANCO, NOTA_DE_MUESTRA[muestra], tiempo, nivel, desafinado, window.audioCtx, destino, { duracion: corte, detuneFinal, rampa });
      contar(muestra);
      return 1;
    }
    if (!sintesis) return 0;
    const nodoDelTaller = nodoListo();
    if (!nodoDelTaller) return 0;
    // La síntesis de respaldo no pasa por la cadena: lleva el peso de la mezcla aquí (ver ajustarLaSalidaALaMezcla).
    const gananciaDeLaSintesis = ganancia * pesoDeLaNaveEnLaMezcla();
    if (gananciaDelTaller && Math.abs(gananciaDelTaller.gain.value - gananciaDeLaSintesis) > 1e-3) gananciaDelTaller.gain.value = gananciaDeLaSintesis;
    const [generador, velocidad, parametros] = sintesis;
    nodoDelTaller.port.postMessage({ type: 'trigger', drum: generador, time: tiempo, velocity: velocidad, params: parametros });
    contar(generador);
    return 1;
  }

  function paso16DelSecuenciador(seqStep) {
    const pasos = window.STEPS || 16;
    return ((Number(seqStep) || 0) % pasos + pasos) % pasos;
  }

  /** El canto de la nave en un paso del break o del final: un soplido de gas cada dos compases, solo a los resonadores. */
  function cantar(paso, compas, tiempo) {
    const cadenaDelTaller = cadenaLista();
    if (!cadenaDelTaller || !cadenaDelTaller.canto) return 0;
    afinarElCanto(cadenaDelTaller.canto, tiempo);
    diagnostico.ultimoMotivoDeSilencio = 'canta la nave';
    // En el uno de cada dos compases (el primero lo ocupan la parada y el freno: el canto entra en el segundo).
    if (paso !== 0 || compas % 2 !== 1) return 0;
    diagnostico.cantos = (diagnostico.cantos || 0) + 1;
    const ganancia = gananciaDelTallerAhora();
    return tocar({ ...SUCESOS.fugaDeGas(compas >> 1), cuanto: 1, sintesis: null, tipo: 'canto' }, tiempo, true, ganancia);
  }

  /** Los toms de la galería en este paso (`alto` = subida o pico, `enLaFrase` = compás 0-7 de la frase). */
  function tomsDeLaGaleria(paso, enLaFrase, alto, tiempo) {
    if (recetaViva().tomsRituales !== true || typeof window.triggerTom !== 'function' || !window.audioCtx) return 0;
    const golpe = (alto && enLaFrase === 7 && paso >= 8)
      ? { tom: ALTURAS_DEL_REDOBLE[Math.min(2, Math.floor((paso - 8) / 3))], fuerza: 0.6 + (paso - 8) * 0.05 }
      : TOMS_DE_LA_GALERIA[paso];
    if (!golpe || (golpe.soloEnLoAlto && !alto)) return 0;
    const destino = (window.channels && window.channels.snare && window.channels.snare.input) || window.drumsBus || window.audioCtx.destination;
    window.triggerTom(window.audioCtx, destino, tiempo, golpe.fuerza, golpe.tom);
    diagnostico.toms = (diagnostico.toms || 0) + 1;
    return 1;
  }

  // Quién lleva la frase: en industrial no hay pista `lead` —la voz que dice la frase es el stab, y `instrument` es la
  // cama tenida—, así que el yunque dobla la primera de estas que tenga nota en el paso (medido 11-05: 0 clips de lead).
  const PISTAS_QUE_DOBLA_EL_YUNQUE = ['lead', 'synth_stab', 'instrument'];
  const PASOS_DE_UNA_TENIDA = 8;
  /** Alturas MIDI de las notas que arrancan en este paso absoluto en la primera pista cantante con nota. */
  function notasDeLaSolistaEn(pasoAbsoluto) {
    if (!Number.isFinite(pasoAbsoluto) || typeof window.getActiveArrangementClipForTrack !== 'function'
        || typeof window.getMidiClip !== 'function' || typeof window.getClipLocalStep !== 'function') return [];
    for (const pista of PISTAS_QUE_DOBLA_EL_YUNQUE) {
      const clip = window.getActiveArrangementClipForTrack(pista, pasoAbsoluto);
      if (!clip || clip.muted || !clip.midiClipId) continue;
      const clipMidi = window.getMidiClip(clip.midiClipId);
      if (!clipMidi || !Array.isArray(clipMidi.notes) || !clipMidi.notes.length) continue;
      const largo = Math.max(1, Number(clipMidi.length) || Number(clip.durationBars || 1) * (window.STEPS || 16));
      const pasoLocal = window.getClipLocalStep(clip, pasoAbsoluto) % largo;
      // Las tenidas de medio compás o más son cama, no frase: el yunque no las dobla.
      const notas = clipMidi.notes.filter((nota) => Math.round(Number(nota.startStep) || 0) === pasoLocal && (Number(nota.durationSteps) || 1) < PASOS_DE_UNA_TENIDA)
        .map((nota) => ({ alto: Math.round(Number(nota.pitch)), pasos: Number(nota.durationSteps) || 1 }));
      if (notas.length) { diagnostico.pistaQueDobla = pista; return notas; }
    }
    return [];
  }

  /** El yunque de la nave dobla la nota de la solista: cents que llevan la grabación a esa nota en su octava. */
  function yunqueQueDobla(taller, pasoAbsoluto, alto) {
    const muestra = YUNQUE_DE_LA_NAVE[taller.nave] || 'yunque-1';
    const propia = NOTA_PROPIA[muestra];
    if (!Number.isFinite(propia)) return [];
    // En el groove, solo las notas con cuerpo (de dos semicorcheas o más): el stab a contratiempo corre y doblarlo
    // entero sería otra batería; en la subida y el pico, todas.
    const notas = notasDeLaSolistaEn(pasoAbsoluto).filter((nota) => alto || nota.pasos >= 2);
    if (!notas.length) return [];
    const nota = notas.reduce((masAguda, otra) => (otra.alto > masAguda.alto ? otra : masAguda));   // la melodía, no el acorde
    let distancia = (((nota.alto - propia) % 12) + 12) % 12;
    if (distancia > 6) distancia -= 12;
    const bpm = Number((window.state || {}).bpm) || 130;
    diagnostico.yunques = (diagnostico.yunques || 0) + 1;
    return [{ ...golpe(muestra, NIVEL_DEL_YUNQUE, null), tipo: 'melodia', octava: distancia / 12, duracion: Math.min(1.2, Math.max(0.12, nota.pasos * 15 / bpm)) }];
  }

  /** Llamado en cada paso del secuenciador (run-sequencer-step.js). Devuelve los golpes disparados. */
  function disparar(seqStep, tiempo, pasoAbsoluto) {
    const taller = tallerDeLaCancion();
    if (!taller) { diagnostico.ultimoMotivoDeSilencio = 'canción sin taller'; return 0; }
    const estado = window.state || {};
    if (estado.__songFinalTacet) return 0;
    const conMuestras = bancoListo();   // se pide ya en la intro: a los 8 compases las grabaciones están
    if (paso16DelSecuenciador(seqStep) === 0) ajustarLaSalidaALaMezcla(tiempo);   // una vez por compás (el paso que llega es el absoluto): el deslizador puede moverse
    const seccion = normalizar(estado.autoComposerMacroPhase);
    const compas = Math.round(Number(estado.autoComposerBarsSinceGenreChange) || 0);
    // En el género Taller la nave abre la canción, pero con sus grabaciones: si el banco aún no ha llegado, espera
    // (arrancar con la síntesis de respaldo y que el motor de verdad no arranque nunca sería peor).
    const abreLaNave = esLaCaraDelTaller();
    if (abreLaNave && !conMuestras && !marcha.enMarcha) { diagnostico.ultimoMotivoDeSilencio = 'la nave espera sus grabaciones'; return 0; }
    const enLaIntroCallada = !abreLaNave && compas < COMPASES_DE_INTRO_SIN_TALLER;
    const enLaIntroDeLaNave = abreLaNave && seccion === 'intro';
    if (SECCIONES_EN_SILENCIO.test(seccion) || enLaIntroCallada) {
      if (seccion !== 'peak') picoAbiertoConCristales = false;
      // Entra un break o el final con el motor en marcha: se para frenando, en el primer paso del silencio.
      if (marcha.enMarcha && conMuestras && SECCIONES_EN_SILENCIO.test(seccion)) {
        const gananciaDeLaParada = gananciaDelTallerAhora();
        tocar({ muestra: motorDe(taller), cuanto: 0.9, sintesis: null, tipo: 'suceso', detuneFinal: SEMITONOS_DE_LA_PARADA * 100, rampa: 1.6, duracion: 1.7 },
          tiempo, conMuestras, gananciaDeLaParada);
        // Y con la parada, lo que cae: en el break frena la cinta; en el final se viene abajo la nave.
        tocar(seccion === 'outro' ? SUCESOS.derrumbe(cancionActual()) : SUCESOS.freno(), tiempo, conMuestras, gananciaDeLaParada);
      }
      marcha = { enMarcha: false, compasDeArranque: -1 };
      const cantaLaNave = SECCIONES_EN_SILENCIO.test(seccion) && compas >= COMPASES_DE_INTRO_SIN_TALLER && conMuestras;
      if (cantaLaNave) return cantar(paso16DelSecuenciador(seqStep), compas, tiempo);
      diagnostico.ultimoMotivoDeSilencio = `calla en ${seccion || 'la intro'}`;
      return 0;
    }
    const ganancia = gananciaDelTallerAhora();
    const pasos = window.STEPS || 16;
    const paso = ((Number(seqStep) || 0) % pasos + pasos) % pasos;
    // El motor arranca en el primer paso que suena (paso 0 del compás: si se entra a mitad, espera al siguiente).
    if (!marcha.enMarcha) {
      if (paso !== 0) return 0;
      marcha = { enMarcha: true, compasDeArranque: compas };
      if (conMuestras) {
        const compasEnSegundos = 240 / (Number(estado.bpm) || 130);
        // El tono de partida va en `arranque.cents`: tocarBuffer arranca ahí y rampa hasta detuneFinal en un compás.
        tocar({ muestra: motorDe(taller), cuanto: 0.85, sintesis: null, tipo: 'suceso', arranque: { cents: SEMITONOS_DEL_ARRANQUE * 100, nivel: 1 }, detuneFinal: 0, rampa: compasEnSegundos }, tiempo, conMuestras, ganancia);
      }
    }
    const enElArranque = marcha.compasDeArranque === compas
      ? { cents: SEMITONOS_DEL_ARRANQUE * 100 * (1 - paso / pasos) * 0.5, nivel: 0.45 + 0.55 * (paso / pasos) } : null;
    // El patrón de las máquinas es un bucle de dos compases por canción; los sucesos van con la forma (más abajo).
    const dadoDelPatron = dadoDe(`patron:${paso}`, compas % 2);
    const cadenaDelTaller = conMuestras ? cadenaLista() : null;
    if (cadenaDelTaller) {
      afinarLosPeines(cadenaDelTaller, tiempo);
    }
    const comoRitmo = (golpeDeRitmo) => ({ ...golpeDeRitmo, tipo: 'ritmo', arranque: enElArranque });
    const comoTextura = (golpeDeTextura) => ({ ...golpeDeTextura, tipo: 'textura' });
    const golpesDelPaso = [];
    if (taller.ritmo) golpesDelPaso.push(...MAQUINAS_DE_RITMO[taller.ritmo](paso, compas, dadoDelPatron).map(comoRitmo));
    if (enLaIntroDeLaNave) {
      // La intro de la nave: la máquina sola y la base, nada más (ni textura suelta, ni frase, ni sucesos).
      const base = conMuestras ? golpesDeFraseo(taller, paso, compas, compas % 8, seccion).filter((golpeDeFrase) => golpeDeFrase.pedal).map(comoTextura) : [];
      golpesDelPaso.push(...base);
      if (cadenaDelTaller) moverLaPuerta(cadenaDelTaller, paso, tiempo, base.length > 0, false);
      let golpesDeLaIntro = 0;
      for (const golpeDelPaso of golpesDelPaso) golpesDeLaIntro += tocar(golpeDelPaso, tiempo, conMuestras, ganancia);
      diagnostico.conMuestras = conMuestras;
      diagnostico.ultimoMotivoDeSilencio = golpesDeLaIntro ? null : 'paso sin golpe';
      return golpesDeLaIntro;
    }
    if (abreLaNave && conMuestras) {
      const alto = seccion === 'build' || seccion === 'peak';
      const enLaFraseDeLaSeccion = (frase.seccion === seccion ? compas - frase.compasDeEntrada : 0) % 8;
      tomsDeLaGaleria(paso, enLaFraseDeLaSeccion, alto, tiempo);
      golpesDelPaso.push(...yunqueQueDobla(taller, Number(pasoAbsoluto), alto));
    }
    if (seccion === 'peak' && taller.ritmoDelPico) {
      // Doce contra dieciséis: la segunda máquina gira en un ciclo de 12 semicorcheas (sus pasos 12-15 no llegan nunca),
      // así que su dibujo se corre un tiempo cada compás contra el de la primera y vuelven a coincidir cada tres
      // compases. Dos máquinas a distinta velocidad que se encuentran: la belleza del proceso, no de la melodía.
      const pasoAbsoluto = compas * pasos + paso;
      const pasoDelCiclo = pasoAbsoluto % CICLO_DE_LA_SEGUNDA_MAQUINA;
      const vueltaDelCiclo = Math.floor(pasoAbsoluto / CICLO_DE_LA_SEGUNDA_MAQUINA);
      const dadoDeLaSegunda = dadoDe(`patron-del-pico:${pasoDelCiclo}`, vueltaDelCiclo % 2);
      golpesDelPaso.push(...MAQUINAS_DE_RITMO[taller.ritmoDelPico](pasoDelCiclo, vueltaDelCiclo, dadoDeLaSegunda)
        .map((golpeDeLaSegunda) => comoRitmo({ ...golpeDeLaSegunda, cuanto: golpeDeLaSegunda.cuanto * NIVEL_DE_LA_SEGUNDA_MAQUINA })));
    }
    if (taller.textura && MAQUINAS_DE_TEXTURA[taller.textura]) {
      // Con grabaciones, el motor de la textura que acompaña lo toca el acompañamiento (afinado): fuera el suyo sin afinar.
      const familiaQueAcompana = conMuestras && ACOMPANAMIENTO[taller.textura] ? ACOMPANAMIENTO[taller.textura].muestra.replace(/-\d+$/, '') : null;
      const base = MAQUINAS_DE_TEXTURA[taller.textura](paso, compas, dadoDelPatron).map(comoTextura);
      golpesDelPaso.push(...(familiaQueAcompana && familiaQueAcompana !== 'plancha' ? base.filter((g) => !String(g.muestra || '').startsWith(familiaQueAcompana)) : base));
    }
    if (conMuestras) {
      if (frase.seccion !== seccion) frase = { seccion, compasDeEntrada: compas };
      golpesDelPaso.push(...golpesDeFraseo(taller, paso, compas, (compas - frase.compasDeEntrada) % 8, seccion)
        .map((golpeDeFrase) => (golpeDeFrase.pedal ? comoTextura(golpeDeFrase) : comoRitmo(golpeDeFrase))));
    }
    // LOS RUIDOS CUENTAN LA CANCIÓN (11-04 noche, «los cristales rompen cuando rompe la canción… los ruidos podían ser
    // más canción»). Antes los sucesos caían al azar (cristales en el compás 24 de cada 32, gas en el 8 de cada 16,
    // derrumbe y freno sueltos): ruido de nave, no forma. Ahora cada uno tiene SU momento:
    //   · el GAS es la subida: en el último compás antes del pico la presión sube (de −7 a +5 semitonos en tres
    //     tiempos) y se corta en el cuarto: un tiempo de aire antes de que rompa;
    //   · los CRISTALES (o la voladura en la mina) rompen solo cuando rompe la canción: el uno del pico;
    //   · el FRENO para la cinta al entrar el break y el DERRUMBE tira la nave al entrar el final (arriba, con la parada).
    const vez = Math.floor(compas / 16) + cancionActual();
    const antesDelPico = seccion === 'build' && normalizar(estado.autoComposerNextMacroPhase) === 'peak';
    if (conMuestras && antesDelPico && paso === 0) {
      const tresTiempos = 180 / (Number(estado.bpm) || 130);
      golpesDelPaso.push({ ...SUCESOS.fugaDeGas(vez), tipo: 'suceso', arranque: { cents: -700, nivel: 1 }, detuneFinal: 500, rampa: tresTiempos, duracion: tresTiempos });
    }
    if (paso === 0 && seccion === 'peak' && !picoAbiertoConCristales) {
      // En la mina el pico se abre con la voladura; en lo demás, con los cristales.
      golpesDelPaso.push(taller.ritmo === 'mina' || taller.textura === 'galeria' ? SUCESOS.explosion() : SUCESOS.cristales(vez));
      picoAbiertoConCristales = true;
    }
    if (seccion !== 'peak') picoAbiertoConCristales = false;
    // La puerta se abre siempre en el paso donde arranca una textura: su ataque no se pierde aunque el patrón diga cerrado.
    if (cadenaDelTaller) moverLaPuerta(cadenaDelTaller, paso, tiempo, golpesDelPaso.some((golpeDelPaso) => golpeDelPaso.tipo === 'textura'), seccion === 'build');
    let golpes = 0;
    for (const golpeDelPaso of golpesDelPaso) golpes += tocar(golpeDelPaso, tiempo, conMuestras, ganancia);
    diagnostico.conMuestras = conMuestras;
    diagnostico.ultimoMotivoDeSilencio = golpes ? null : 'paso sin golpe';
    return golpes;
  }

  function estado() {
    return Object.assign({ taller: tallerDeLaCancion(), nodo: !!nodo, cadena: !!cadena }, diagnostico, { porGenerador: Object.assign({}, diagnostico.porGenerador), ultimosAfinados: diagnostico.ultimosAfinados.slice(), frase: Object.assign({}, frase), marcha: Object.assign({}, marcha), sitios: cadena ? cadena.paneos.size : 0 });
  }

  window.TallerDeIndustrial = Object.freeze({ disparar, alBombo, estado, salida: () => (cadena ? cadena.salida : null), salidaDelCanto: () => (cadena && cadena.canto ? cadena.canto.salida : null), MAQUINAS_DE_RITMO, MAQUINAS_DE_TEXTURA, NOTA_DE_MUESTRA, NIVEL_DE_MUESTRA });   // el nivel, también para el taller del mando (mando-taller.js)
})();
