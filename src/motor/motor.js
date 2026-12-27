/**
 * MOTOR — la fachada pública del compositor (fase A del plan
 * docs/PLAN-MOTOR-LIBRERIA-2026-09-16.md).
 *
 * Qué es: UN namespace (`window.Motor`) que hace oficial lo que el harness de la huella
 * (`scripts/eval/clip-midi-fingerprint.js`) lleva haciendo desde julio: sembrar el azar,
 * montar el AutoDJ con el género clavado, refrescar todos los clips gestionados en orden
 * estable y devolver las notas. Eso ES componer una canción sin tocar la interfaz.
 *
 * Qué NO es todavía: puro. Corre sobre el estado global de la app (`state`,
 * `arrangementState`, el AutoDJ entero). Por eso `componer()` TOMA EL MANDO del AutoDJ:
 * clava el género, pone `playing` y fija la raíz/fase. En un navegador headless, en una
 * WebView o en la página del compositor eso es lo deseado; en la app en directo es
 * "componer esta canción ahora", y lo que había se pierde. La fase B lo purifica.
 *
 * CONTRATO DE EQUIVALENCIA: con la misma semilla y los mismos compases, la huella de
 * `componer()` tiene que ser IDÉNTICA a la del harness para cada género
 * (`npm run check:motor` lo comprueba). Por eso la secuencia de llamadas, los campos de
 * estado que se fijan y hasta el orden de las claves del volcado están copiados del
 * harness a la letra: cada tirada de Math.random cuenta.
 */
(function () {
  'use strict';

  // VERSIÓN DEL MOTOR = CONTRATO DE REPRODUCIBILIDAD. La misma semilla da la misma canción dentro
  // de la misma versión MAYOR.MENOR; un cambio que mueva una nota sube la MENOR (y el paquete
  // `ravero-motor` la publica como su propia versión). Quien use la semilla como asset —Anarkopia
  // guarda el número y espera la misma pieza— fija también la versión. `componer()` la devuelve.
  const VERSION = '0.3.0';

  // mulberry32: el mismo PRNG del harness. Sembrar aquí y no en el llamador permite que
  // la misma semilla dé la misma canción en la web, en Node-con-Chrome y en una WebView.
  function crearAzarSembrado(semilla) {
    let estadoDelAzar = semilla >>> 0;
    let tiradas = 0;
    const azar = function azarSembrado() {
      tiradas += 1;
      estadoDelAzar |= 0; estadoDelAzar = (estadoDelAzar + 0x6D2B79F5) | 0;
      let t = Math.imul(estadoDelAzar ^ (estadoDelAzar >>> 15), 1 | estadoDelAzar);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    azar.tiradas = () => tiradas;
    return azar;
  }

  // FNV-1a de 32 bits sobre el volcado por género: el mismo hash que imprime el harness.
  function fnv1a(texto) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < texto.length; i += 1) {
      hash ^= texto.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16);
  }

  // Copia del cálculo de aplicarTempoDeLaReceta (reroll-song-variation.js, privada): la franja
  // `bpm` de la receta son dos fracciones 0..1 del rango del género; el tempo es su centro.
  function tempoDeLaCara(genero, receta) {
    const rango = (typeof window.rangoTempoDelGenero?.deLaReceta === 'function') ? window.rangoTempoDelGenero.deLaReceta(genero, receta)
      : ((typeof window.rangoTempoDelGenero === 'function') ? window.rangoTempoDelGenero(genero) : null);
    if (!rango || !Number.isFinite(rango.min) || !Number.isFinite(rango.max)) return null;
    if (!receta || !Array.isArray(receta.bpm)) return Math.round((rango.min + rango.max) / 2);
    const centroFranja = (Number(receta.bpm[0]) + Number(receta.bpm[1])) / 2;
    const objetivo = Math.round(rango.min + (rango.max - rango.min) * Math.min(1, Math.max(0, centroFranja)));
    const techo = Number(window.BPM_CAP);
    // Suelo y techo del accesor (no 60/200 a mano): el adagio (55-76) y el reel (hasta 260) se salían de ellos.
    const suelo = window.rangoTempoDelGenero?.suelo?.() || 60;
    const techoDelMotor = window.rangoTempoDelGenero?.techo?.() || 200;
    return Math.max(suelo, Math.min(techoDelMotor, (Number.isFinite(techo) && techo >= 60) ? Math.min(objetivo, techo) : objetivo));
  }

  function fijarGenero(genero) {
    if (typeof window.setAutoComposerGenre !== 'function') {
      throw new Error('Motor: falta setAutoComposerGenre (setter canónico del género)');
    }
    window.setAutoComposerGenre(genero, { mode: 'manual' });
  }

  function clipsGestionadosEnOrdenEstable() {
    const clips = (window.arrangementState && window.arrangementState.clips) || [];
    return clips
      .filter((clip) => clip && window.esClipDelMotor(clip)
        && !(typeof window.isAudioArrangementClip === 'function' && window.isAudioArrangementClip(clip)))
      .sort((a, b) => String(a.trackId).localeCompare(String(b.trackId))
        || (Number(a.startBar) || 0) - (Number(b.startBar) || 0)
        || String(a.id).localeCompare(String(b.id)));
  }

  // La fila de volcado del harness, carácter a carácter: de ella sale la huella.
  // UN CLIP EN TICKS SE HASHEA CON SUS TICKS (2026-11-05, fase 2 de la resolución en ticks): su verdad es `startTick` y
  // una nota movida dentro de su celda no cambiaba la huella. Solo en clips con la marca (ResolucionDeClip.clipEnTicks):
  // la fila de un clip de pasos —todos hoy— es exactamente la de antes, así que la huella en 4/4 no se mueve.
  function filaDeHuella(clip, notasDelClip, ok) {
    const midiDelClip = clip && clip.midiClipId && window.midiClips ? window.midiClips[clip.midiClipId] : null;
    const enTicks = Boolean(window.ResolucionDeClip && midiDelClip && window.ResolucionDeClip.clipEnTicks(midiDelClip));
    const notas = notasDelClip
      .map((nota) => {
        const fila = [
          Number(nota.pitch ?? nota.midi ?? nota.note) || 0,
          Number(nota.startStep ?? nota.start) || 0,
          Math.round((Number(nota.durationSteps ?? nota.duration) || 0) * 1e4) / 1e4,
          Math.round((Number(nota.velocity) || 0) * 1e4) / 1e4,
          Math.round((Number(nota.microShift) || 0) * 1e4) / 1e4,
        ];
        if (enTicks && Number.isFinite(Number(nota.startTick))) fila.push(Number(nota.startTick), Number(nota.durationTicks) || 0);
        return fila;
      })
      .sort((x, y) => x[1] - y[1] || x[0] - y[0]);
    return `${clip.trackId}@${clip.startBar}#${ok ? 1 : 0}:${JSON.stringify(notas)}`;
  }

  /**
   * Compone una canción entera con el AutoDJ y devuelve sus notas.
   *
   * @param {object} peticion
   * @param {string} peticion.genero      id de género (house, flamenco, celtic…)
   * @param {number} [peticion.semilla]   si se da, el azar se siembra y la canción es reproducible
   * @param {number} [peticion.compases]  largo pedido (mínimo 4; el AutoDJ siembra al menos 64)
   * @param {number} [peticion.raiz]      raíz MIDI de la frase (57 = La, como el harness)
   * @param {string} [peticion.fase]      macro-fase del AutoDJ ('peak' por defecto; solo parrilla)
   * @param {string} [peticion.cara]     nombre de cara (subestilo) del género, de Motor.generos()[i].caras;
   *                                      vacío = sorteo normal. Se fuerza con forceSongRecipe y se
   *                                      devuelve a como estaba al salir
   * @param {boolean} [peticion.completa] true = corre el bar-loop compás a compás (canción entera:
   *                                      secciones, lead, arp…) con reloj virtual; false = solo la
   *                                      parrilla sembrada, que es lo que mide el harness
   * @returns {object} { version, genero, semilla, compases, tempo, escala, cara, raiz, pistas, huella, tiradas, errores }
   */
  /**
   * RELOJ VIRTUAL para la canción completa: run-bar y sus gobernadores leen Date.now y
   * performance.now (warmups de pared, cooldowns, fases). Con reloj real, dos pasadas del
   * mismo código toman decisiones distintas; con reloj congelado del todo, los warmups no
   * terminan nunca. El reloj avanza un compás por compás, a tempo, y se devuelve al salir.
   * ANCLADO al instante real de arranque: hay marcas tomadas ANTES de componer (el instante
   * del último cambio de género, el fin del warmup móvil) contra las que el motor resta
   * "ahora". Si el reloj virtual arrancara en una época fija, esas restas dependerían de
   * cuánto tardó en cargar la página, y dos pasadas del mismo código divergirían.
   */
  function crearRelojVirtual() {
    const original = { dateNow: Date.now, perfNow: window.performance ? window.performance.now : null };
    const dateAlArrancar = original.dateNow.call(Date);
    const perfAlArrancar = original.perfNow ? original.perfNow.call(window.performance) : 0;
    let avanceVirtualMs = 0;
    return {
      instalar() {
        Date.now = () => dateAlArrancar + avanceVirtualMs;
        if (window.performance) window.performance.now = () => perfAlArrancar + avanceVirtualMs;
      },
      avanzar(ms) { avanceVirtualMs += ms; },
      restaurar() {
        Date.now = original.dateNow;
        if (window.performance && original.perfNow) window.performance.now = original.perfNow;
      },
    };
  }

  /**
   * AZAR CAPTURADO EN LA CARGA: PatternVariationManager (variación infinita de la batería,
   * un gancho que envuelve runAutoComposerBar) se siembra con Math.random() al construirse,
   * antes de que nadie pueda sembrar nada. Dos navegadores frescos → dos semillas → el gancho
   * tira un número distinto de dados en el compás 0 y toda la canción diverge (cazado con
   * el espía de pilas, 2026-09-16). Se resiembra desde la semilla del motor SIN consumir
   * tiradas del PRNG (la parrilla debe seguir dando el hash del harness). Devuelve la función
   * que deja los motores como estaban.
   */
  function resembrarMotoresDeVariacion(semilla, tieneSemilla) {
    const gestorDeVariacion = (window.ProfessionalSystems && typeof window.ProfessionalSystems.getVariationManager === 'function')
      ? window.ProfessionalSystems.getVariationManager() : null;
    // La semilla vive en los DOS motores internos (drumEngine y melodyEngine), no en el gestor.
    const motoresDeVariacion = gestorDeVariacion
      ? [gestorDeVariacion.drumEngine, gestorDeVariacion.melodyEngine].filter((m) => m && typeof m === 'object') : [];
    const estadoOriginal = motoresDeVariacion.map((m) => ({ motor: m, variationSeed: m.variationSeed, currentBar: m.currentBar }));
    if (tieneSemilla) {
      motoresDeVariacion.forEach((m, indice) => {
        m.variationSeed = (((semilla + indice * 7919) * 0.618033988749895) % 1) * 1000;
        if (Number.isFinite(m.currentBar)) m.currentBar = 0;
      });
    }
    return () => {
      for (const { motor, variationSeed, currentBar } of estadoOriginal) {
        motor.variationSeed = variationSeed;
        if (currentBar !== undefined) motor.currentBar = currentBar;
      }
    };
  }

  /** Volumen de cada canal, redondeado a milésimas: la foto que se guarda por compás. */
  function fotoDeFaders(state) {
    const foto = {};
    // Los ajustes que el AutoDJ mueve por sección (buses, sidechain, swing, comp…): sin ellos la
    // reproducción con el AutoDJ apagado se queda con los de la última sección (bus de batería a
    // 0,70 de la intro en toda la canción, medido). Clave reservada, no es una pista.
    if (window.AjustesDelMotor) foto.__ajustes = window.AjustesDelMotor.foto();
    // EL PATRÓN VIVO DEL COMPÁS (2026-09-22). El transporte no toca solo las notas del clip:
    // multiplica cada golpe por `patternVelocities[pista][paso]` y consulta `patterns` para
    // decidir si la pista suena en ese paso. Con el AutoDJ apagado (Escuchar y .wav del
    // Composer) nadie los reescribe y se quedaban los del ÚLTIMO compás compuesto: en reggae,
    // un one-drop con la caja solo en el paso 8 y el clap a cero → snare, clap, brass y
    // guitar_lead con 0 disparos en 16 compases teniendo cientos de notas. Clave reservada.
    foto.__patron = {
      patterns: copiaProfunda(state.patterns),
      patternVelocities: copiaProfunda(state.patternVelocities),
      snareRimshot: copiaProfunda(state.snareRimshot),
    };
    for (const [pista, canal] of Object.entries(state.channels || {})) {
      if (!canal) continue;
      const volumen = Number(canal.volume);
      if (Number.isFinite(volumen)) foto[pista] = Math.round(volumen * 1000) / 1000;
    }
    return foto;
  }

  function copiaProfunda(valor) {
    if (valor === undefined || valor === null) return valor;
    return JSON.parse(JSON.stringify(valor));
  }

  /**
   * Repone la foto de un compás (faders, ajustes y patrón vivo) para tocar la canción con el
   * AutoDJ apagado. Un único sitio para el Composer y el export offline: si cada uno repone
   * su parte, el que se olvida de una clave toca otra canción (ver `__patron` arriba).
   */
  function reponerCompas(foto) {
    if (!foto) return;
    const state = window.state || {};
    if (foto.__ajustes && window.AjustesDelMotor) window.AjustesDelMotor.reponer(foto.__ajustes);
    if (foto.__patron) {
      for (const [campo, valor] of Object.entries(foto.__patron)) {
        if (valor !== undefined && valor !== null) state[campo] = copiaProfunda(valor);
      }
      // El snapshot anti-cambios-a-mitad-de-compás de schedule-note se tomaría del patrón viejo.
      state.patternsSnapshot = null;
      state.patternsSnapshotBar = null;
    }
    // Después del patrón: la firma de lo grabado se toma con el patrón ya repuesto.
    if (foto.__golpes) window.GolpesDelCompas?.reponerCompas(foto.__golpes);
    if (typeof window.setChannelVolume !== 'function') return;
    for (const [pista, volumen] of Object.entries(foto)) {
      if (pista.startsWith('__')) continue;
      try { window.setChannelVolume(pista, volumen, { userTouched: true }); } catch (error) { window.RedDeFallos?.avisar(error, 'Motor.reponerCompas: fader de una pista'); }
    }
  }

  /** Una pista del resultado: quién la escribió y sus notas en steps, sin referencias al clip vivo. */
  function pistaDeHuella(clip, notasDelClip, ok, genero) {
    const traza = clip.__compositionTrace || null;
    return {
      id: String(clip.trackId),
      inicioCompas: Number(clip.startBar) || 0,
      escrita: Boolean(ok),
      instrumento: (typeof window.getGenreTrackInstrument === 'function')
        ? (window.getGenreTrackInstrument(genero, clip.trackId) || null) : null,
      generador: traza && traza.generator ? String(traza.generator) : null,
      traza,
      notas: notasDelClip.map((nota) => ({
        midi: Number(nota.pitch ?? nota.midi ?? nota.note) || 0,
        inicio: Number(nota.startStep ?? nota.start) || 0,
        duracion: Number(nota.durationSteps ?? nota.duration) || 0,
        velocidad: Number(nota.velocity) || 0,
        microDesfase: Number(nota.microShift) || 0,
      })),
    };
  }

  /**
   * CANCIÓN ENTERA: el bar-loop compás a compás, como lo corre la validación de navegador
   * (scripts/validate/autodj-browser-snapshot.js). Es lo que planta secciones, lead, arp,
   * stab y el arco intro→outro; la parrilla sembrada sola solo tiene bajo/acordes/kit de
   * los primeros ~30 compases. Devuelve el valor previo de MOTOR_CONSERVAR_CLIPS para que
   * componer lo reponga al salir.
   */
  function correrCancionCompleta({ state, genero, compases, compasesSembrados, STEPS, reloj, marca, errores, fadersPorCompas }) {
    // LONGITUD DEL ARRANGEMENT = la canción. El reciclador de clips gestionados
    // (managed-clip-lifecycle) conserva solo `longitud/2 + 2` clips por pista y borra los más
    // viejos; con la longitud por defecto (o la que la app tenga guardada en localStorage,
    // 16) una canción de 64 compases se queda con los últimos ~20 y el resto no existe →
    // "no suena" (cazado en el Chrome del usuario). Se fija DESPUÉS de la siembra para no
    // mover la parrilla que mide el harness.
    if (window.arrangementState) {
      window.arrangementState.length = Math.max(Number(window.arrangementState.length) || 0, compasesSembrados + 8);
    }
    // El harness nunca corrió este bucle por sus entradas vivas: aquí van con reloj virtual y,
    // en el entorno de check:motor, con analysers congelados.
    const msPorCompas = (60 / (Number(state.bpm) || 120)) * 4 * 1000;
    // Sin poda de clips pasados mientras se compone (ver run-bar-maintenance): la canción
    // entera tiene que quedar en el arrangement para poder tocarla o renderizarla.
    const conservarClipsOriginal = window.MOTOR_CONSERVAR_CLIPS;
    window.MOTOR_CONSERVAR_CLIPS = true;
    for (let compas = 0; compas < compases; compas += 1) {
      fijarGenero(genero);
      state.playing = true;
      state.playbackStepCounter = compas * STEPS;
      // run-bar calcula SU compás desde autoComposerTransportAbsoluteStep si existe; rancio
      // (63 de una canción anterior) la maintenance podaba con la ventana de otro sitio.
      state.autoComposerTransportAbsoluteStep = compas * STEPS;
      try { window.runAutoComposerBar?.(); } catch (error) { errores.push(`runAutoComposerBar@${compas}: ${error.message} @ ${String(error.stack || '').split('\n')[1] || ''}`.trim()); }
      marca(`compas${compas}.bar`);
      try { window.runAutoDjBarMaintenance?.(compas); } catch (error) { errores.push(`runAutoDjBarMaintenance@${compas}: ${error.message}`); }
      marca(`compas${compas}.mantenimiento`);
      if (compas % 4 === 0) {
        try { window.refreshAutoDjMelodicClipsUnified?.(); } catch (error) { errores.push(`refreshAutoDjMelodicClipsUnified@${compas}: ${error.message}`); }
      }
      const foto = fotoDeFaders(state);
      // LOS GOLPES QUE NO ESTÁN EN EL PATRÓN (2026-11-06): el baterista de la banda, los fantasmas de caja y los golpes de
      // cadencia no están en ningún clip; se deciden con el compás compuesto (golpes-del-compas.js). Aquí quedan escritos
      // con su compás, con el patrón de ESTA foto, para que el Composer y el export los toquen tal cual y las varas los lean.
      try {
        const golpes = window.GolpesDelCompas?.fotoDelCompas(compas);
        if (golpes) foto.__golpes = golpes;
      } catch (error) { errores.push(`golpes del compás@${compas}: ${error.message}`); }
      fadersPorCompas.push(foto);
      reloj.avanzar(msPorCompas);
      marca(`compas${compas}`);
    }
    return conservarClipsOriginal;
  }

  /**
   * GÉNERO PREVIO DEL SUBSISTEMA AUTODJ, neutralizado. AutoDJSubsystem.setGenre (lo llama
   * applyAutoComposerGenreImmediate) hace return si el género "no cambió", y su género previo
   * sale de localStorage o de un sorteo AL CARGAR: en dos páginas distintas puede ser el pedido
   * o no, y entonces una tira dos dados de escala/raíz y la otra no (cazado app-vs-bundle en
   * la tirada 6). Se deja en OTRO género antes de sembrar, así "cambia" siempre y en todas.
   */
  function neutralizarGeneroPrevioDelAutoDj(genero) {
    if (!window.AutoDJSubsystem || typeof window.AutoDJSubsystem.setGenre !== 'function') return;
    try { window.AutoDJSubsystem.setGenre(genero === 'house' ? 'techno' : 'house', { origin: 'app' }); } catch (error) { window.RedDeFallos?.avisar(error, 'Motor.componer: neutralizar el género previo del AutoDJ'); }
  }

  function componer(peticion) {
    const opciones = peticion || {};
    const genero = String(opciones.genero || '').toLowerCase().trim();
    if (!genero) throw new Error('Motor.componer: falta el género');
    if (!window.state || typeof window.refreshAutoDjManagedClipMidi !== 'function') {
      throw new Error('Motor.componer: la app no ha terminado de cargar (state / refreshAutoDjManagedClipMidi)');
    }
    const compases = Math.max(4, Number(opciones.compases) || 24);
    const compasesSembrados = Math.max(64, compases);
    const raiz = Number.isFinite(Number(opciones.raiz)) ? Number(opciones.raiz) : 57;
    const fase = String(opciones.fase || 'peak');
    const completa = Boolean(opciones.completa);
    const cara = String(opciones.cara || '').trim();
    const tieneSemilla = Number.isFinite(Number(opciones.semilla));
    const semilla = tieneSemilla ? (Number(opciones.semilla) >>> 0) : null;

    neutralizarGeneroPrevioDelAutoDj(genero);
    const azarOriginal = Math.random;
    const azar = tieneSemilla ? crearAzarSembrado(semilla) : null;
    if (azar) Math.random = azar;
    const reloj = crearRelojVirtual();
    const puntosDeControl = [];
    const marca = (etiqueta) => { if (azar) puntosDeControl.push(`${etiqueta}=${azar.tiradas()}`); };
    const errores = [];
    let restaurarGestor = () => {};
    let conservarClipsOriginal;
    // CARA forzada: el mismo camino que el selector de la app (forceSongRecipe → pickSongRecipe
    // la respeta en el sorteo del bootstrap). Se restaura lo que hubiera al salir.
    const caraForzadaOriginal = window.__forceSongRecipe;
    if (typeof window.forceSongRecipe === 'function') window.forceSongRecipe(cara || null);
    try {
      const state = window.state;
      // El reloj virtual se instala ANTES del bootstrap: applyAutoComposerGenreImmediate anota
      // el instante del cambio de género y el bar-loop resta "ahora" contra él (asentamiento
      // de 6,2 s). Instalado después, esa resta llevaba dentro la duración real del bootstrap.
      // En el entorno congelado de check:motor devuelve los mismos valores que el harness.
      reloj.instalar();
      restaurarGestor = resembrarMotoresDeVariacion(semilla, tieneSemilla);
      // --- Bootstrap, en el orden EXACTO del harness (cada tirada cuenta) ---
      window.AUTODJ_DJ_BLEND = false;
      // El harness además pisaba pickNextAutoComposerGenre para clavar el género. Aquí no:
      // nadie lo llama durante el bootstrap (grep 2026-09-16) y la huella sale idéntica sin
      // pisarlo (house, celtic y goa comprobados). El candado es autoComposerGenreManualLock.
      // El género va por su setter canónico (trío genre/locked/manualLock + pending;
      // check:writers bloquea la propiedad a pelo). En modo manual hace las mismas cuatro
      // escrituras que el harness y ninguna tirada de azar: huella idéntica (verificado).
      fijarGenero(genero);
      state.autoComposerEnabled = true;
      state.autoComposerSongwriterMode = true;
      state.autoComposerSongLengthBars = compasesSembrados;
      state.autoComposerLongFormBars = compasesSembrados;
      state.playing = true;
      state.playbackStepCounter = 0;
      // Los relojes de lo que sonaba antes no son de esta pieza: con ellos la siembra se cree en una ventana a mitad de
      // canción y todas las pistas entran de golpe en el compás 0.
      state.autoComposerTransportAbsoluteStep = 0;
      state.autoComposerWindowStartBar = 0;
      marca('inicio');
      try { window.setAutoComposerEnabled?.(true); } catch (error) { errores.push(`setAutoComposerEnabled: ${error.message}`); }
      marca('enabled');
      try { window.applyAutoComposerGenreImmediate?.(genero); } catch (error) { errores.push(`applyAutoComposerGenreImmediate: ${error.message}`); }
      marca('applyImmediate');
      try { window.ensureAutoDjHandsFreeState?.({ forceSeed: true, seedBars: compasesSembrados }); } catch (error) { errores.push(`ensureAutoDjHandsFreeState: ${error.message}`); }
      marca('handsFree');
      try { window.ensureAutoDjArrangementSeed?.({ bars: compasesSembrados }); } catch (error) { errores.push(`ensureAutoDjArrangementSeed: ${error.message}`); }
      marca('seed');

      const STEPS = window.STEPS || 16;
      // FADERS POR COMPÁS: los volúmenes de canal son una SALIDA de la composición (el AutoDJ los
      // mueve por sección: intro fina, groove lleno, outro a cero) y no viven en los clips. Quien
      // reproduzca la canción con el AutoDJ apagado se queda con los faders tal como acabó el
      // último compás (medido: acordes, bombo, colchón a 0 → "no suena"). Se graban aquí y la
      // reproducción los repone compás a compás.
      const fadersPorCompas = [];
      if (completa) {
        conservarClipsOriginal = correrCancionCompleta({ state, genero, compases, compasesSembrados, STEPS, reloj, marca, errores, fadersPorCompas });
      } else {
        // Solo parrilla (ver el harness: runAutoComposerBar consume entradas vivas del motor).
        // El seed ya creó la parrilla de clips; se fijan a mano los campos que lee el refresco.
        state.autoComposerPhraseRoot = raiz;
        state.autoComposerBandChordRoot = raiz;
        state.autoComposerKeyShift = 0;
        state.autoComposerMacroPhase = fase;
        state.autoComposerCycleCounter = 8;
        fijarGenero(genero);
        state.playing = true;
        state.playbackStepCounter = 0;
      }
      marca('estadoFijado');

      // --- Refresco de todos los clips gestionados, en orden estable ---
      const filas = [];
      const pistas = [];
      for (const clip of clipsGestionadosEnOrdenEstable()) {
        let ok = false;
        try {
          ok = window.refreshAutoDjManagedClipMidi(clip);
        } catch (error) {
          filas.push(`ERR:${clip.trackId}:${error.message}`);
          errores.push(`${clip.trackId}@${clip.startBar}: ${error.message}`);
          continue;
        }
        const midiClip = window.getMidiClip?.(clip.midiClipId);
        const notasDelClip = (midiClip && midiClip.notes) || [];
        filas.push(filaDeHuella(clip, notasDelClip, ok));
        pistas.push(pistaDeHuella(clip, notasDelClip, ok, genero));
      }
      const texto = filas.join('\n');
      const receta = state.autoComposerSongRecipe || null;
      // TEMPO: la siembra no corre compases, así que state.bpm se queda en el de la app (120)
      // y el tempo REAL de la cara lo resuelve aplicarTempoDeLaReceta al arrancar el bar-loop,
      // que aquí no existe. Se calcula igual que allí (centro de la franja `bpm` de la receta
      // dentro del rango del género) y se escribe en state.bpm DESPUÉS del refresco: antes
      // cambiaría la huella, porque el refresco lee state.bpm.
      const tempo = tempoDeLaCara(genero, receta) || (Number(state.bpm) || 120);
      state.bpm = tempo;
      compasesDeLaUltimaCancion = compases;
      return {
        version: VERSION,
        genero,
        semilla,
        compases,
        completa,
        caraPedida: cara || null,
        tempo,
        rangoTempo: (typeof window.rangoTempoDelGenero === 'function') ? (window.rangoTempoDelGenero(genero) || null) : null,
        escala: state.autoComposerScale || null,
        cara: receta && receta.name ? String(receta.name) : null,
        raiz,
        fase,
        unidad: 'step (16 por compás)',
        pistas,
        fadersPorCompas,
        huella: {
          hash: fnv1a(texto),
          clips: filas.length,
          notas: pistas.reduce((total, pista) => total + pista.notas.length, 0),
        },
        // LO QUE LA HUELLA DE NOTAS NO VE (2026-11-06, PLAN-MOTOR-LIBRERIA §3g (c)): el patrón vivo, los golpes fuera de los
        // clips (__golpes), los ajustes de sección (__ajustes) y los faders de cada compás. Va APARTE de `huella` para no
        // mover la red de notas de la que tiran las demás sesiones; solo en canción completa (sin compases, null).
        huellaDeLaMezcla: fadersPorCompas.length ? {
          hash: fnv1a(JSON.stringify(fadersPorCompas)),
          compases: fadersPorCompas.length,
          golpes: fadersPorCompas.reduce((total, foto) => total + Object.values(foto.__golpes?.porFuente || {})
            .reduce((suma, pasos) => suma + pasos.reduce((enElPaso, golpes) => enElPaso + golpes.length, 0), 0), 0),
        } : null,
        tiradas: azar ? azar.tiradas() : null,
        puntosDeControl,
        errores,
      };
    } finally {
      if (typeof window.forceSongRecipe === 'function') window.forceSongRecipe(caraForzadaOriginal || null);
      if (conservarClipsOriginal === undefined) delete window.MOTOR_CONSERVAR_CLIPS; else window.MOTOR_CONSERVAR_CLIPS = conservarClipsOriginal;
      restaurarGestor();
      Math.random = azarOriginal;
      reloj.restaurar();
    }
  }

  /** Bancos reales que un género puede pedir: tabla del género + mapa pista→instrumento + paleta de lead. */
  function bancosDelGenero(genero) {
    const clave = String(genero || '').toLowerCase();
    const tablaBancos = window.AUTO_COMPOSER_GENRE_BANKS || {};
    const claveBancos = (typeof window.claveGeneroVirtual === 'function') ? window.claveGeneroVirtual(tablaBancos, clave) : clave;
    const mapaPistas = (window.GENRE_TRACK_INSTRUMENTS || {})[clave] || {};
    const paletaLead = (window.GENRE_LEAD_PALETTE || {})[clave] || [];
    const bancosReales = window.INSTRUMENT_REAL_SAMPLER_BANKS || {};
    const candidatos = [
      ...(tablaBancos[claveBancos] || []),
      ...Object.values(mapaPistas),
      ...paletaLead,
    ].filter((entrada) => typeof entrada === 'string' && entrada && entrada !== 'none');
    return [...new Set(candidatos)].filter((entrada) => Object.prototype.hasOwnProperty.call(bancosReales, entrada));
  }

  /**
   * Deja el entorno listo para que `componer()` sea reproducible: precarga los bancos reales del
   * género y espera a que estén en caché. Necesario porque el bootstrap RAMIFICA según qué bancos
   * están cacheados (`isBankCached` en apply-genre-immediate, reroll-song-variation, bar-runner…):
   * con la caché a medias, la misma semilla daba canciones distintas según el orden de llegada de
   * la red (cazado el 2026-09-16: el A/B de check:motor fallaba una de cada dos veces).
   *
   * @returns {Promise<{ bancos: string[], cargados: string[], faltan: string[] }>}
   */
  /**
   * ESPERAR SIN MIRAR EL RELOJ (2026-09-18). Todas las esperas de `preparar` contaban con
   * `Date.now() < limite`, y en los entornos reproducibles (la vara, la CLI, Node) Date.now está
   * CONGELADO: la condición era siempre cierta y, si lo esperado no llegaba nunca —el paquete
   * `ravero-motor` sin bancos descargados—, el bucle no salía jamás. Se cuentan vueltas.
   * Devuelve true si la condición se cumplió, false si se agotó la paciencia.
   */
  async function esperarA(condicion, tiempoMaximoMs, cadaMs) {
    const vueltasMaximas = Math.max(1, Math.ceil(tiempoMaximoMs / cadaMs));
    for (let vuelta = 0; vuelta < vueltasMaximas; vuelta += 1) {
      if (condicion()) return true;
      await new Promise((resolver) => setTimeout(resolver, cadaMs));
    }
    return condicion();
  }

  /**
   * Los bancos reales que tiene AHORA cada canal (state.channels[*].instrument): lo que va a sonar
   * de verdad, frente a bancosDelGenero, que es todo lo que el género PODRÍA usar (house declara
   * 5 y su canción usa 2; medido el 2026-09-24). Lo usan la radio y los tonos para descargar solo
   * lo necesario tras sembrar o componer.
   */
  function bancosDeLasPistas() {
    if (typeof window.isInstrumentSamplerBankKey !== 'function') return [];
    // La guitarra metal de los duros tiene pista en todas las canciones y suena en una o dos de diez: su banco (18 MB) solo
    // cuenta en las que la llevan.
    const guitarraMetal = window.GuitarraMetalDeLosDuros;
    return [...new Set(Object.entries((window.state && window.state.channels) || {})
      .filter(([pista]) => !guitarraMetal || pista !== guitarraMetal.ID_DE_LA_PISTA || Boolean(guitarraMetal.ventana()))
      .map(([, canal]) => String((canal && canal.instrument) || ''))
      .filter((instrumento) => instrumento && window.isInstrumentSamplerBankKey(instrumento)))];
  }

  async function preparar(genero, opciones) {
    const tiempoMaximoMs = Math.max(1000, Number(opciones && opciones.tiempoMaximoMs) || 90000);
    // AUDIO: sin AudioContext no se decodifica ningún banco y la precarga no termina nunca. En la
    // app lo crea el primer gesto del usuario; en la página del motor no hay gesto. El mismo
    // camino que el gesto (warmupAudioFromUserGesture → createAudioGraph) para no inventar otro.
    if (!window.audioCtx && typeof window.warmupAudioFromUserGesture === 'function') {
      try { window.warmupAudioFromUserGesture(); } catch (error) { window.RedDeFallos?.avisar(error, 'Motor.preparar: despertar el audio'); }
    }
    // SISTEMAS PROFESIONALES A MANO: el gancho de variación de batería (PatternVariationManager,
    // envuelve runAutoComposerBar y tira un dado por nota fantasma) se instala solo cuando un
    // timer de 1 s ve el contexto de audio corriendo. En el navegador ese timer ya corrió cuando alguien
    // llama a preparar; en Node (o en cualquier arranque rápido) todavía no, y la canción sale
    // SIN ese gancho: un dado menos en el compás 0 y toda la partitura distinta (cazado con el
    // espía de pilas, 2026-09-17). Se llama al init idempotente aquí para que el gancho exista
    // en los dos lados antes de componer.
    if (window.ProfessionalSystems && typeof window.ProfessionalSystems.init === 'function') {
      try { window.ProfessionalSystems.init(); } catch (error) { window.RedDeFallos?.avisar(error, 'Motor.preparar: arrancar ProfessionalSystems'); }
    }
    // opciones.bancos: SOLO esos (p. ej. [] o los de las pistas). Por defecto, todos los del género:
    // es lo que hace reproducible la semilla, y lo que necesitan el Composer y las varas.
    const bancos = Array.isArray(opciones && opciones.bancos) ? opciones.bancos : bancosDelGenero(genero);
    const estaEnCache = (banco) => (typeof window.isBankCached === 'function') && window.isBankCached(banco);
    const pendientes = () => bancos.filter((banco) => !estaEnCache(banco));
    // UN BANCO QUE YA NO VA A LLEGAR NO SE ESPERA (2026-10-30). La precarga es secuencial y se espera entera:
    // lo que sigue pendiente al volver es lo que ella ya no trae —muestras que no están (panflute y conga dan
    // 404 en un clon: ready-lite/ va en .gitignore) o bancos que el tope de 16 expulsó en la misma tanda
    // (fusion pide 20)—. Esperarlos agotaba tiempoMaximoMs en CADA canción: arabic 99 s, funk 96 s, fusion
    // ~110 s frente a 4-8 s de house o hardrock. Ahora se espera solo a que no quede carga viva; lo que
    // falte sale en `faltan`, igual que antes al agotar el tiempo. Ver docs/caras/bancos-que-no-cargan-en-el-arnes-2026-10-30.md.
    let precargaTerminada = false;
    if (pendientes().length && typeof window.preloadInstrumentBanks === 'function') {
      try { await window.preloadInstrumentBanks(pendientes()); } catch (error) { window.RedDeFallos?.avisar(error, 'Motor.preparar: precargar bancos'); }
      precargaTerminada = true;
    }
    // Y además: NINGUNA precarga ni carga en vuelo de ningún otro banco. El compositor también
    // ramifica por bancos de OTROS géneros (el solista invitado de reroll-song-variation pregunta
    // isBankCached por un candidato ajeno), y al arrancar la app precarga su propia paleta.
    const hayCargasVivas = () => (
      ((typeof window.precargasDeBancosActivas === 'function') ? window.precargasDeBancosActivas() : 0) > 0
      || ((typeof window.cargasDeBancoEnVuelo === 'function') ? window.cargasDeBancoEnVuelo() : 0) > 0
    );
    await esperarA(() => (precargaTerminada || !pendientes().length) && !hayCargasVivas(), tiempoMaximoMs, 200);
    // Y la BATERÍA REAL: se auto-activa cuando termina de cargar su kit (real-drum-samples.js,
    // un setInterval + promesa). Con la máquina cargada, unas páginas llegaban a componer con
    // state.realDrumsEnabled=true y otras no, y el kit decide patrones y relleno (cazado por la
    // foto de check:motor). Se fuerza la carga y se espera: el estado de partida es uno.
    let bateriaReal = null;
    // opciones.bateria === false: quien llama carga él el kit que toca (tonos.html usa
    // asegurarKitsParaExport, que sabe si el estilo va con el kit de club). Sin esto, house bajaba
    // DOS kits: el normal aquí (24 s con 4G) y el de club después (2026-09-25).
    if (typeof window.enableRealDrums === 'function' && !(opciones && opciones.bateria === false)) {
      try {
        bateriaReal = await Promise.race([
          // Los kits de ESTE género (todas sus caras): la carga general solo trae los del estilo que ya suena.
          Promise.resolve(window.prepararKitDelGenero?.(genero, { conTodasSusCaras: true })).then(() => window.enableRealDrums()),
          new Promise((resolver) => setTimeout(() => resolver('tiempo agotado'), tiempoMaximoMs)),
        ]);
      } catch (_error) { bateriaReal = 'error'; }
      // CARRERA con el auto-cargador del kit (setInterval de 500 ms en real-drum-samples.js): si
      // él ya estaba cargando, loadRealDrumKit devuelve `kitLoaded` (false) SIN esperar. En la
      // página del motor el AudioContext nace en este mismo preparar, así que la carrera se da
      // siempre. Se espera a que uno de los dos termine: el estado manda, no el valor devuelto.
      await esperarA(() => !window.state || window.state.realDrumsEnabled === true, tiempoMaximoMs, 200);
      bateriaReal = Boolean(window.state && window.state.realDrumsEnabled) || bateriaReal;
    }
    // PROGRESIONES APRENDIDAS: chord-ngram-sampler carga su modelo (fetch), y luego un
    // setInterval espera a HarmonyEngine + el select #harmonyProgression para INYECTAR 5
    // progresiones por género en AUTO_COMPOSER_HARMONY_PROFILES. Si se compone antes de que ese
    // timer corra, el pool de house tiene 2 progresiones en vez de 7 y phrase-plan elige otra:
    // misma rítmica, otras alturas en bajo, acordes y solista (Node vs navegador, 2026-09-17).
    // Se espera al modelo y se inyecta a mano (idempotente): el pool es el mismo en ambos lados.
    const muestreadores = ['MelodyNgramSampler', 'ChordNgramSampler', 'DrumsPositionalSampler', 'BassNgramSampler']
      .map((nombre) => window[nombre]).filter((muestreador) => muestreador && typeof muestreador.isReady === 'function');
    try { if (typeof window.scheduleModelLoad === 'function' && typeof window.scheduleModelLoad.flushNow === 'function') window.scheduleModelLoad.flushNow(); } catch (error) { window.RedDeFallos?.avisar(error, 'Motor.preparar: forzar la carga de modelos'); }
    const modelosListos = await esperarA(() => muestreadores.every((muestreador) => muestreador.isReady()), tiempoMaximoMs, 100);
    if (window.ChordNgramSampler && typeof window.ChordNgramSampler.injectLearnedProgressions === 'function') {
      try { window.ChordNgramSampler.injectLearnedProgressions(); } catch (error) { window.RedDeFallos?.avisar(error, 'Motor.preparar: inyectar progresiones aprendidas'); }
    }
    const faltan = pendientes();
    return { bancos, cargados: bancos.filter((banco) => !faltan.includes(banco)), faltan, cargasVivasAlSalir: hayCargasVivas(), bateriaReal, modelosListos };
  }

  /**
   * El arrangement que acaba de componer `componer()`, como Standard MIDI File (Blob).
   * Envuelve el escritor que ya existe (src/export/midi-export.js): PPQ 480, canal 10 GM.
   * Acaba en el compás pedido, aunque el arrangement siga (se siembran al menos 64).
   */
  let compasesDeLaUltimaCancion = null;
  function aMidi() {
    if (!window.MidiExport || typeof window.MidiExport.buildMidiBlob !== 'function') {
      throw new Error('Motor.aMidi: MidiExport no está cargado');
    }
    return window.MidiExport.buildMidiBlob({ compases: compasesDeLaUltimaCancion });
  }

  /** Catálogo: ids de género con su rango de tempo y sus caras (subestilos), en orden de tabla. */
  function generos() {
    const todos = Array.isArray(window.AUTO_COMPOSER_ALL_GENRES) && window.AUTO_COMPOSER_ALL_GENRES.length
      ? window.AUTO_COMPOSER_ALL_GENRES
      : Object.keys(window.AUTO_COMPOSER_STYLE_POOLS || {});
    return todos
      .map((id) => String(id).toLowerCase())
      .filter((id) => id && id !== 'mixed')
      .map((id) => {
        const rango = (typeof window.rangoTempoDelGenero === 'function') ? window.rangoTempoDelGenero(id) : null;
        const caras = (typeof window.recetasDelGenero === 'function') ? window.recetasDelGenero(id) : [];
        return { id, tempo: rango || null, caras };
      });
  }

  /**
   * SEMBRAR LA PÁGINA ENTERA (2026-10-08). `componer` siembra el azar solo mientras compone su
   * arrangement; quien recorre la canción por fuera (el arnés de scripts/lib/arnes-cancion.js, que
   * llama a runAutoComposerBar compás a compás) no tenía forma de pedir lo mismo, y la misma canción
   * grabada dos veces cambiaba la batería en 31 de 32 compases. Aquí se hace lo que hace componer:
   * Math.random sembrado y los motores de variación resembrados desde la misma semilla. Devuelve
   * una función que lo deja todo como estaba, y `tiradas()` para trazar dónde diverge una pasada.
   */
  function sembrar(semilla) {
    const azarOriginal = Math.random;
    const azar = crearAzarSembrado(Number(semilla) >>> 0);
    Math.random = azar;
    const restaurarVariacion = resembrarMotoresDeVariacion(Number(semilla) >>> 0, true);
    const restaurar = () => { Math.random = azarOriginal; restaurarVariacion(); };
    restaurar.tiradas = azar.tiradas;
    return restaurar;
  }

  window.Motor = Object.freeze({ VERSION, preparar, sembrar, bancosDelGenero, bancosDeLasPistas, componer, aMidi, generos, fnv1a, reponerCompas });
})();
