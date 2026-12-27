/**
 * RELEVO DE MEZCLA — al pasar del centro, los géneros se dan el relevo (2026-10-07)
 * ============================================================================
 * MEDIDO el 10-06: por encima del 50 % el reparto de papeles decía «arabic lleva el pulso» y así
 * cambiaban el tempo, el patrón de batería y el bajo… pero las PISTAS, el KIT y los ESCRITORES
 * seguían siendo los del género primario, porque toda esa maquinaria lee `state.autoComposerGenre`,
 * no el reparto. techno + arabic al 65 % era un techno con ritmo árabe; arabic + techno al 80 %, un
 * árabe con sub. La mitad alta del deslizador hacía la mitad del trabajo.
 *
 * LA SOLUCIÓN: al SOLTAR el deslizador por encima del centro, el relevo de verdad — el secundario
 * pasa a primario por la misma vía que un cambio manual de género (kit, pistas, escritores,
 * re-siembra), el antiguo primario pasa a ser el alma, y el deslizador salta a su espejo
 * (65 % → 35 %). Así la mitad alta es idéntica a la baja pero al revés, y reutiliza todo lo que
 * ya funciona por debajo del centro. Los selectores lo enseñan, y el rótulo dice quién manda.
 *
 * Solo en `change` (al soltar), no en `input`: durante el arrastre se seguiría cruzando el centro
 * y el relevo se dispararía en cada evento (ping-pong). Mientras arrastras por encima del 50 %
 * suena lo de siempre; al soltar, el relevo.
 *
 * NO toca la deriva automática (DerivaDeGenero): su outro al 78 % es un tramo transitorio que
 * remata con el RELEVO EN LA FRONTERA de canción que ya existe (relevoPropuesto). Dos relevos a la
 * vez serían un ping-pong por compás.
 *
 * Knob: window.RELEVO_DE_MEZCLA = false.
 *
 * QUE EL 1 % NO SEA OTRA CANCIÓN (2026-10-08, usuario: «al pasar la mezcla al 51 % cambia demasiado en
 * solo un 1 %, no está muy compensado»). MEDIDO techno + arabic, soltando del 50 al 51 % en el compás 11:
 * canción 2 → 3, 142 → 110 BPM de golpe, La frigio → Re maqam, a mitad de frase. Que cambie quién lleva
 * el pulso es el relevo; lo demás sobraba. Tres compensaciones, cada una con su knob para el A/B:
 *   · EN FRASE (RELEVO_EN_FRASE): el relevo espera al próximo compás múltiplo de 4. Si el deslizador
 *     vuelve al centro o por debajo antes de llegar, se cancela.
 *   · MISMA TÓNICA: la base nueva sigue en la tónica que sonaba, a la octava
 *     más cercana de la que sorteó; su escala es la suya (es su identidad).
 *   · EL TEMPO VIAJA (RELEVO_TEMPO_QUE_VIAJA): del tempo de antes al de la base nueva en 8 compases,
 *     como un DJ con el pitch. El vehículo es el bloqueo de tempo (sin él, run-bar re-sortea el
 *     objetivo cada compás y lo devuelve de golpe); se devuelve como estaba al acabar el viaje. Con el
 *     bloqueo del usuario puesto no hay viaje: manda el suyo. El destino sigue siendo el tempo
 *     idiomático de la base (genre-blend, 10-05: el punto medio era «un tempo de nadie»).
 *
 * LA CANCIÓN SIGUE DONDE ESTABA (2026-11-17, el usuario: «que no reinicie la canción, que la siga pero en el nuevo
 * género, para que no haya corte musical»). Conservar el reloj (11-03) dejaba a la base nueva en el MISMO COMPÁS de
 * OTRA forma. Medido en directo, rock + industrial soltando en el compás 51, en pleno groove: cuatro compases de
 * subida y dieciséis de break — de −14 a −45 dB durante doce segundos; techno + industrial, de groove a subida con
 * el bajo callado seis compases. Ahora la base nueva entra en la MISMA FASE que sonaba (groove → su groove, pico →
 * su pico) y a la misma altura de esa fase: `seguirEnLaMismaFase`.
 *
 * EL TEMA Y LA PROGRESIÓN CRUZAN EL RELEVO (2026-11-17, «conserva también el tema y la progresión en el relevo»). La
 * base nueva sortea su canción (cara, timbres, batería, bajo: eso ES el relevo), pero hereda de la que sonaba:
 *   · EL TEMA: la partitura de la canción (PartituraDeCancion, en grados de escala) pasa tal cual y se canta sobre la
 *     escala de la base nueva.
 *   · LA PROGRESIÓN: los acordes que SONABAN (la raíz por compás de los clips de los últimos compases, sea cual sea
 *     la familia que los escribió) se repiten con su mismo período, por el gancho que ya siguen todas las familias
 *     (AlineacionExterna, fuente 'relevo', la de menos prioridad). Una raíz que no esté en la escala nueva se lleva a
 *     su nota más cercana. Si lo que sonaba era un pedal (un solo acorde: techno, industrial), no hay nada que
 *     heredar y la base nueva trae su armonía.
 * Las dos herencias duran lo que la canción en curso; la siguiente nace limpia. Vive en src/autodj/herencia-del-relevo.js.
 *
 * EL PORCENTAJE ES DE QUIEN LO PUSO (2026-11-17, «al pasar del 50 % a veces hace cosas raras, no respeta los
 * porcentajes que yo asigno»). Tras el relevo se le daba el espejo a la deriva automática como si lo hubiera sorteado
 * la rotación, y la deriva lo hacía viajar con cada cambio de fase (medido: 35 → 36,5 → 48 % en veinte compases, con
 * el deslizador marcando 35; en el outro habría decantado al 78 % y cambiado la base otra vez). El relevo lo pide una
 * mano: la deriva se retira (`DerivaDeGenero.respetarLaMano`).
 */
(function () {
  'use strict';

  const SLIDERS = ['autoDjBlendUnified', 'autoComposerGenreBlend', 'mdjBlend'];

  function fijarValor(id, valor) {
    const elemento = document.getElementById(id);
    if (elemento && String(elemento.value) !== String(valor)) elemento.value = String(valor);
  }

  function pintarSliders(blend) {
    const pct = Math.round(blend * 100);
    fijarValor('autoDjBlendUnified', pct);
    fijarValor('autoComposerGenreBlend', blend);
    fijarValor('mdjBlend', pct);
    for (const id of ['autoDjBlendUnifiedValue', 'autoComposerGenreBlendValue', 'mdjBlendVal']) {
      const span = document.getElementById(id);
      if (span) span.textContent = pct + '%';
    }
  }

  const COMPASES_POR_FRASE = 4;
  const COMPASES_DEL_VIAJE_DE_TEMPO = 8;
  const MS_ENTRE_VISTAZOS = 50;   // mientras se espera el destino, un tempo ajeno suena como mucho esto
  let relevoPendiente = null;   // { compasDelRelevo }
  let viajeDeTempo = null;      // { desde, hasta, compasDeSalida, bloqueoPrevio, bpmDeBloqueoPrevio }
  let vigilante = null;
  let ultimoAterrizaje = null;  // diagnóstico: { fase, compasesMovidos } del último relevo

  function compasActual() {
    const st = window.state || {};
    return Math.floor((Number(st.playbackStepCounter) || 0) / (Number(window.STEPS) || 16));
  }

  function hayQueRelevar(st) {
    if (window.RELEVO_DE_MEZCLA === false || !st) return false;
    const secundario = String(st.autoComposerSecondaryGenre || 'none');
    const primario = String(st.autoComposerGenre || '');
    return secundario !== 'none' && Boolean(secundario) && Boolean(primario) && primario !== secundario
      && (Number(st.autoComposerGenreBlend) || 0) > 0.5;
  }

  function conservarLaTonica(st, raizDeAntes) {
    const raizNueva = Number(st.autoComposerPhraseRoot);
    if (!Number.isFinite(raizDeAntes) || !Number.isFinite(raizNueva)) return;
    const salto = (((Math.round(raizDeAntes) - Math.round(raizNueva)) % 12) + 12) % 12;
    if (salto === 0) return;
    st.autoComposerPhraseRoot = Math.round(raizNueva) + (salto > 6 ? salto - 12 : salto);
    // Lo escrito en la tónica que sorteó la base nueva está en otra tonalidad (ver el reroll, 09-06).
    try { window.limpiarMaterialDeOtraTonalidad?.('tonica'); } catch (e) { window.RedDeFallos?.avisar(e, 'relevo: conservar la tónica'); }
  }

  // EL DESTINO PUEDE LLEGAR DESPUÉS (medido rock + jazz: en el relevo el tempo seguía en 114 y el de la cara
  // nueva, 145, lo escribió otro camino un compás más tarde — sin destino no había viaje y saltaba). Si aún
  // no hay tempo nuevo, el viaje espera hasta dos compases a que alguien lo escriba y lo toma como destino.
  const COMPASES_ESPERANDO_EL_DESTINO = 2;
  function empezarElViajeDeTempo(st, bpmDeAntes, haciaElTempoDeLaCara) {
    // Con el bloqueo del USUARIO no hay viaje (manda el suyo); uno prestado (tocar encima, un enlace) lo arbitra TempoPrestado.
    const bloqueoDelUsuario = st.autoComposerTempoLockEnabled && !(window.TempoPrestado?.quienes?.() || []).length;
    if (bloqueoDelUsuario || !(bpmDeAntes > 0) || !window.TempoPrestado) return;
    viajeDeTempo = { desde: bpmDeAntes, hasta: null, compasDeSalida: null, esperarDestinoHasta: compasActual() + COMPASES_ESPERANDO_EL_DESTINO,
      compasDeEmpezar: compasActual(), genero: String(st.autoComposerGenre || ''), haciaElTempoDeLaCara: haciaElTempoDeLaCara === true };
    buscarElDestino(st);
  }

  /** Acaba el viaje y suelta el bloqueo prestado (vuelve como estaba, o al préstamo de más prioridad que quede). */
  function terminarElViaje() {
    viajeDeTempo = null;
    window.TempoPrestado?.soltar?.('relevo');
  }

  function buscarElDestino(st) {
    // Si el cambio de género ya lanzó su rampa corta, su destino es el tempo de la base nueva.
    const destinoDeLaRampa = Number(window.GenreTransition?.destinoDeLaRampaDeTempo?.());
    // Y la rampa corta con que el compositor lleva el tempo de la cara nueva (reroll, 11-03): su destino es el mismo, y
    // el viaje la sustituye (las dos a la vez se pelearían: el tempo iría y vendría).
    const destinoDelCompositor = st.autoComposerTempoRampActive === true ? Number(st.autoComposerTempoRampToBpm) : NaN;
    // EL BOTÓN DE GÉNERO (12-12): la canción nueva ya trae el tempo de su cara, y nadie lo escribe en `state.bpm` hasta
    // el siguiente ciclo (medido reggae → trance: 25 s a 81 BPM y luego 20 BPM en cuatro segundos). Ese es el destino.
    const tempoDeLaCara = viajeDeTempo.haciaElTempoDeLaCara ? Number(st.autoComposerBpmDeLaCancion) : NaN;
    const destino = destinoDeLaRampa > 0 ? destinoDeLaRampa
      : (destinoDelCompositor > 0 ? destinoDelCompositor : (tempoDeLaCara > 0 ? tempoDeLaCara : Number(st.bpm)));
    if (Math.abs(destino - viajeDeTempo.desde) >= 2) {
      // DOBLE O MITAD: EL PULSO SE QUEDA (2026-11-19, jam reggae 82 → ska 170: el viaje era un acelerón de 88 BPM en
      // ocho compases). Si el tempo nuevo es casi el doble o la mitad, se salta de golpe al múltiplo exacto: la negra
      // de antes es la blanca de ahora (o al revés) y el pie sigue el mismo pulso, como cuando una banda dobla.
      const proporcion = destino / viajeDeTempo.desde;
      const multiplo = (proporcion >= 1.8 && proporcion <= 2.2) ? 2 : ((proporcion >= 0.45 && proporcion <= 0.56) ? 0.5 : null);
      if (multiplo) {
        viajeDeTempo.hasta = Math.round(viajeDeTempo.desde * multiplo * 10) / 10;
        viajeDeTempo.compasDeSalida = compasActual() - COMPASES_DEL_VIAJE_DE_TEMPO;
        viajeDeTempo.compases = COMPASES_DEL_VIAJE_DE_TEMPO;
        fijarTempoDelViaje(st, viajeDeTempo.hasta);
        return;
      }
      viajeDeTempo.hasta = destino;
      viajeDeTempo.compasDeSalida = compasActual();
      // Cuanto más lejos, más largo: 168 → 113 en ocho compases se oía como un frenazo. Unos 4 BPM por compás, de 8 a 16.
      viajeDeTempo.compases = Math.max(COMPASES_DEL_VIAJE_DE_TEMPO, Math.min(2 * COMPASES_DEL_VIAJE_DE_TEMPO,
        Math.round(Math.abs(destino - viajeDeTempo.desde) / 4)));
      fijarTempoDelViaje(st, viajeDeTempo.desde);
    } else if (compasActual() > viajeDeTempo.esperarDestinoHasta) {
      terminarElViaje();   // la base nueva vive al mismo tempo: no hay viaje
    }
  }

  // El bloqueo, PRESTADO por TempoPrestado (un dueño para enlace, relevo y tocar encima: cruzados se pisaban). Si el
  // usuario lo toca durante el viaje, el préstamo se pierde y el viaje se acaba: manda él.
  function fijarTempoDelViaje(st, bpm) {
    // La rampa de 2,5 s del cambio de género se cruzaría con el viaje (y puede arrancar un instante después).
    window.GenreTransition?.cancelarRampaDeTempo?.();
    st.autoComposerTempoRampActive = false;   // la rampa corta del compositor, igual: manda el viaje
    if (!window.TempoPrestado.pedir('relevo', bpm)) viajeDeTempo = null;
  }

  function avanzarElViajeDeTempo(st) {
    const progreso = Math.min(1, (compasActual() - viajeDeTempo.compasDeSalida) / (viajeDeTempo.compases || COMPASES_DEL_VIAJE_DE_TEMPO));
    const suavizado = progreso * progreso * (3 - 2 * progreso);
    fijarTempoDelViaje(st, viajeDeTempo.desde + (viajeDeTempo.hasta - viajeDeTempo.desde) * suavizado);
    if (viajeDeTempo && progreso >= 1) terminarElViaje();
  }

  function vigilar() {
    const st = window.state;
    if (relevoPendiente) {
      // Parado, o con la cuenta reiniciada por un play (revisión 10-09: el compás del relevo se contaba desde cero), ya.
      const cuentaReiniciada = compasActual() < relevoPendiente.compasDelRelevo - 2 * COMPASES_POR_FRASE;
      if (!hayQueRelevar(st)) relevoPendiente = null;
      else if (!st.playing || cuentaReiniciada || compasActual() >= relevoPendiente.compasDelRelevo) { relevoPendiente = null; relevar(); }
    }
    // El viaje se acaba si se para, si un play reinicia la cuenta (antes extrapolaba: 60 o 200 BPM durante 8 compases) o
    // si el género cambia por otro camino (el viaje tiraría hacia el tempo de una base que ya no suena).
    if (viajeDeTempo && st && (!st.playing || compasActual() < viajeDeTempo.compasDeEmpezar || String(st.autoComposerGenre || '') !== viajeDeTempo.genero)) {
      terminarElViaje();
    }
    if (viajeDeTempo && st) {
      if (viajeDeTempo.hasta === null) buscarElDestino(st);
      else avanzarElViajeDeTempo(st);
    }
    if (!relevoPendiente && !viajeDeTempo) { clearInterval(vigilante); vigilante = null; }
  }

  function despertarAlVigilante() {
    if (!vigilante) vigilante = setInterval(vigilar, MS_ENTRE_VISTAZOS);
  }

  function relevarSiCruzaElCentro() {
    const st = window.state;
    if (!hayQueRelevar(st)) return false;
    if (window.RELEVO_EN_FRASE !== false && st.playing === true) {
      const compasDelRelevo = (Math.floor(compasActual() / COMPASES_POR_FRASE) + 1) * COMPASES_POR_FRASE;
      if (!relevoPendiente || relevoPendiente.compasDelRelevo !== compasDelRelevo) {
        relevoPendiente = { compasDelRelevo };
        if (typeof window.refreshAutoComposerStatus === 'function') {
          window.refreshAutoComposerStatus(`relevo en el compás ${compasDelRelevo + 1}: ${st.autoComposerSecondaryGenre} toma el pulso`);
        }
      }
      despertarAlVigilante();
      return true;
    }
    return relevar();
  }

  // Las seis fases de las formas (get-macro-phase-profile.js) se emparejan por su nombre; si la forma nueva no tiene
  // la que sonaba, vale el tramo de energía más parecida que no sea ni la entrada ni la salida.
  function sitioEnLaCancion() {
    const plan = window.PlanDeCancion && typeof window.PlanDeCancion.actual === 'function' ? window.PlanDeCancion.actual() : null;
    if (!plan || !Array.isArray(plan.segmentos) || !plan.segmentos.length) return null;
    const compasMusical = window.PlanDeCancion.barActual();
    const tramo = plan.segmentos.find((segmento) => compasMusical >= segmento.desde && compasMusical <= segmento.hasta);
    if (!tramo) return null;
    const largo = tramo.hasta - tramo.desde + 1;
    return { fase: String(tramo.key), fraccion: (compasMusical - tramo.desde) / largo, energia: Number(tramo.energia) };
  }

  function tramoDondeSeguir(segmentos, sitioDeAntes, compasMusical) {
    const distanciaA = (segmento) => (compasMusical < segmento.desde ? segmento.desde - compasMusical
      : (compasMusical > segmento.hasta ? compasMusical - segmento.hasta : 0));
    const elMasCercano = (lista) => lista.reduce((mejor, segmento) => (distanciaA(segmento) < distanciaA(mejor) ? segmento : mejor), lista[0]);
    const deLaMismaFase = segmentos.filter((segmento) => String(segmento.key) === sitioDeAntes.fase);
    if (deLaMismaFase.length && !sitioDeAntes.laViejaSeAcababa) return elMasCercano(deLaMismaFase);
    if (!Number.isFinite(sitioDeAntes.energia)) return null;
    const delCuerpo = segmentos.filter((segmento) => !/^(intro|outro)$/.test(String(segmento.key)) && Number.isFinite(Number(segmento.energia)));
    if (!delCuerpo.length) return null;
    const diferencia = (segmento) => Math.abs(Number(segmento.energia) - sitioDeAntes.energia);
    const menorDiferencia = Math.min(...delCuerpo.map(diferencia));
    const igualDeFuertes = delCuerpo.filter((segmento) => diferencia(segmento) <= menorDiferencia + 0.05);
    // Si la vieja se acababa, el más cercano es el último tramo fuerte de la nueva: se le acabaría también. El primero.
    if (sitioDeAntes.laViejaSeAcababa) return igualDeFuertes.reduce((primero, segmento) => (segmento.desde < primero.desde ? segmento : primero), igualDeFuertes[0]);
    return elMasCercano(igualDeFuertes);
  }

  /**
   * Mueve la canción de la base nueva para que en ESTE compás suene la fase que sonaba antes del relevo. Hacia delante
   * con el desplazamiento de canción (el del «dame el drop» del mando: lo leen el reloj macro, la frontera de run-bar y
   * el plan); hacia atrás, plantando el arranque de la canción más tarde en sus dos relojes.
   */
  function seguirEnLaMismaFase(st, sitioDeAntes) {
    if (!sitioDeAntes || !window.PlanDeCancion) return null;
    const PASOS = Number(window.STEPS) || 16;
    // El ciclo de la base nueva se publica al sonar su primer compás; el plan lo necesita ya.
    try {
      const reloj = typeof window.getAutoComposerCycleClock === 'function' ? window.getAutoComposerCycleClock() : null;
      if (reloj && reloj.totalBars > 0) st.autoComposerEffectiveCycleBars = reloj.totalBars;
    } catch (e) { window.RedDeFallos?.avisar(e, 'relevo: ciclo de la base nueva'); }
    window.PlanDeCancion.reiniciar();
    const plan = window.PlanDeCancion.actual();
    if (!plan || !Array.isArray(plan.segmentos) || !plan.segmentos.length) return null;
    const compasMusical = window.PlanDeCancion.barActual();
    const tramoDeAhora = plan.segmentos.find((segmento) => compasMusical >= segmento.desde && compasMusical <= segmento.hasta);
    if (tramoDeAhora && String(tramoDeAhora.key) === sitioDeAntes.fase && !sitioDeAntes.laViejaSeAcababa) return { fase: sitioDeAntes.fase, compasesMovidos: 0 };
    const destino = tramoDondeSeguir(plan.segmentos, sitioDeAntes, compasMusical);
    if (!destino) return null;
    // A la misma altura de la fase, en frontera de frase y dejándole al menos una frase por delante.
    const largo = destino.hasta - destino.desde + 1;
    const dentro = Math.max(0, Math.min(Math.floor((sitioDeAntes.fraccion * largo) / COMPASES_POR_FRASE) * COMPASES_POR_FRASE, largo - COMPASES_POR_FRASE));
    const compasesMovidos = destino.desde + dentro - compasMusical;
    if (compasesMovidos > 0) {
      st.autoComposerDesplazamientoDeCancion = Math.max(0, Math.round(Number(st.autoComposerDesplazamientoDeCancion) || 0)) + compasesMovidos;
    } else if (compasesMovidos < 0) {
      st.autoComposerSongStartStep = Math.max(0, Number(st.autoComposerSongStartStep) || 0) - compasesMovidos * PASOS;
      st.__songBoundaryBase = (Number(st.__songBoundaryBase) || 0) - compasesMovidos;
    }
    window.PlanDeCancion.reiniciar();
    return { fase: String(destino.key), compasesMovidos };
  }

  /**
   * EL BOTÓN DE GÉNERO TAMBIÉN SIGUE LA CANCIÓN (2026-12-12, el usuario: «cuando cambias géneros con el botón, que no
   * haga saltos, que entren bien, que se fusionen bien»). Medido en directo, techno → reggae → trance → metal en pleno
   * groove: cada cambio era una canción nueva desde su intro (de −20 a −30 dB durante veinte compases), con el máster a
   * 0,3 en el empalme y el tempo a su aire (123 → 81 en dos segundos; o 25 s clavado en el viejo). El relevo del
   * deslizador ya lo hacía bien: aquí el cambio a mano pasa por lo mismo. `sitioDelCambioAMano` se pide ANTES de cambiar el
   * género (dónde va la canción y a qué tempo) y `seguirConOtroGenero` DESPUÉS de sortear la canción nueva: entra en la
   * misma fase y el tempo viaja. En la intro y en el final no hay canción que seguir (`sigue: false`): la nueva empieza
   * de cero, pero el tempo viaja igual (medido techno → reggae en la intro: 122 → 81 en dos segundos).
   */
  // EL TOPE DEL BOTÓN, TAMBIÉN EN SEGUNDOS (2026-12-14). Ocho compases son 15 s a 128 BPM pero 24 s a 80: medido en
  // reggae, el botón parecía no hacer nada (dos pulsaciones llegaron a los 20-24 s). El tope sigue en compases (entra en
  // frontera de ciclo, nunca a media frase) pero no pasa de los que caben en ~12 s, y nunca menos de 4.
  const SEGUNDOS_DE_ESPERA_DEL_BOTON = 12;
  function compasesDeEsperaDelBoton() {
    const compasesPedidos = Math.max(4, Number(window.GENRE_SWITCH_MAX_WAIT_BARS) || 8);
    const segundosPorCompas = 240 / Math.max(40, Number((window.state || {}).bpm) || 120);
    return Math.max(4, Math.min(compasesPedidos, Math.floor(SEGUNDOS_DE_ESPERA_DEL_BOTON / segundosPorCompas)));
  }

  function sitioDelCambioAMano() {
    const st = window.state;
    // Solo el género pedido a mano que entra a mitad de canción: en la frontera de canción la saliente ya terminó.
    if (!st || st.playing !== true || st.autoComposerPendingGenreManual !== true || st.__empalmeEnFronteraDeCancion === true
        || st.autoComposerPendingGenre === st.autoComposerGenre) return null;
    try {
      const sitio = sitioEnLaCancion();
      if (!sitio) return null;
      // EL CAMBIO QUE CAE EN EL FINAL (2026-12-12). Seguir «la misma fase» cuando la vieja está en su final dejaba a la
      // nueva al borde del suyo: medido metal → techno, de ocho segundos a veinte compases de género nuevo y luego un
      // outro largo a −23 LUFS, que se oye como dos cambios seguidos. La vieja se acababa, la nueva no: entra con la
      // misma fuerza, pero en su PRIMER tramo fuerte y desde el principio de ese tramo, con toda su canción por delante.
      const laViejaSeAcababa = sitio.fase === 'final';
      return { ...sitio, ...(laViejaSeAcababa ? { laViejaSeAcababa, fraccion: 0 } : {}), sigue: !/^(intro|outro)$/.test(sitio.fase), bpm: Number(st.bpm), relojDeLaCancion: st.autoComposerBarsSinceGenreChange };
    } catch (e) { window.RedDeFallos?.avisar(e, 'cambio a mano: sitio en la canción'); return null; }
  }
  function seguirConOtroGenero(sitio) {
    const st = window.state;
    if (!st || !sitio) return null;
    try {
      if (viajeDeTempo) terminarElViaje();
      if (sitio.sigue) {
        st.autoComposerBarsSinceGenreChange = sitio.relojDeLaCancion;
        ultimoAterrizaje = seguirEnLaMismaFase(st, sitio);
      }
      if (window.RELEVO_TEMPO_QUE_VIAJA !== false) { empezarElViajeDeTempo(st, sitio.bpm, true); despertarAlVigilante(); }
    } catch (e) { window.RedDeFallos?.avisar(e, 'cambio a mano: seguir la canción'); }
    return ultimoAterrizaje;
  }

  function relevar() {
    const st = window.state;
    if (!hayQueRelevar(st)) return false;
    if (viajeDeTempo) terminarElViaje();   // un segundo relevo a mitad del primero: el viaje viejo no sigue tirando
    // El blend del deslizador queda atrás: la deriva automática no debe topar con él por casualidad (revisión 10-09).
    window.RepartoDePapeles?.contenerElCentro?.(null);
    // Con sus nombres virtuales (2026-11-05): el selector reescribe «taller» a industrial y enciende su modo, y el
    // viejo primario Taller entra al alma como la nave. Con los troncos, ir y volver devolvía industrial a secas.
    const secundario = window.SegundoGenero.aLaVista(st);
    const primarioViejo = window.SegundoGenero.primarioConSuNombre(st);
    const troncosDelEmpalme = [String(st.autoComposerGenre), String(st.autoComposerSecondaryGenre)];   // el respiro mira tablas
    const blendEspejo = Math.round((1 - (Number(st.autoComposerGenreBlend) || 0)) * 100) / 100;
    const raizDeAntes = Number(st.autoComposerPhraseRoot);
    const bpmDeAntes = Number(st.bpm);
    // EL RELEVO NO ES UNA CANCIÓN NUEVA (2026-11-03, el usuario: «paso del 50 al 51 % y se produce un cambio muy
    // brusco»). El cambio de base iba por la vía manual, que pone a cero el reloj de la canción: la base nueva entraba
    // con su intro, a mitad de la canción —de pico a intro en un 1 %—, y sin respiro que lo tapara. Un relevo es
    // quién lleva el pulso, no volver a empezar: se conserva el sitio de la canción (fase y energía siguen) y el
    // empalme lleva el respiro corto de las fronteras.
    const relojDeLaCancion = st.autoComposerBarsSinceGenreChange;
    let sitioDeAntes = null;
    try { sitioDeAntes = st.playing === true ? sitioEnLaCancion() : null; } catch (e) { window.RedDeFallos?.avisar(e, 'relevo: sitio en la canción'); }
    try { if (st.playing === true && window.HerenciaDelRelevo) window.HerenciaDelRelevo.dejar(st); } catch (e) { window.RedDeFallos?.avisar(e, 'relevo: herencia de tema y progresión'); }
    if (st.playing === true && window.Transitions && typeof window.Transitions.initiateGenreTransition === 'function') {
      try { window.Transitions.initiateGenreTransition(troncosDelEmpalme[0], troncosDelEmpalme[1], { userInitiated: true, enFronteraDeCancion: true }); }
      catch (e) { window.RedDeFallos?.avisar(e, 'relevo: respiro del empalme'); }
    }

    // El relevo por la vía manual: el selector Pro es la autoridad de la UI (lock, apply, pending).
    const selectorPro = document.getElementById('autoComposerGenre');
    if (selectorPro) {
      selectorPro.value = secundario;
      selectorPro.dispatchEvent(new Event('change'));
    }
    if (window.SegundoGenero.primarioConSuNombre(st) !== secundario && typeof window.setAutoComposerGenre === 'function') {
      window.setAutoComposerGenre(secundario, { mode: 'manual', apply: st.playing === true ? 'smooth' : 'immediate' });
    }
    if (st.playing === true) {
      st.autoComposerBarsSinceGenreChange = relojDeLaCancion;
      try { ultimoAterrizaje = seguirEnLaMismaFase(st, sitioDeAntes); } catch (e) { window.RedDeFallos?.avisar(e, 'relevo: seguir en la misma fase'); }
    }
    window.SegundoGenero.fijar(st, primarioViejo);
    st.autoComposerGenreBlend = blendEspejo;
    fijarValor('autoDjGenreUnified', secundario);
    fijarValor('mdjGenre', secundario);
    for (const id of ['autoDjSecondaryGenreUnified', 'autoComposerSecondaryGenre', 'mdjSecondary']) fijarValor(id, primarioViejo);
    pintarSliders(blendEspejo);
    if (typeof window.applyBlendedGenreSettings === 'function') {
      try { window.applyBlendedGenreSettings(); } catch (e) { window.RedDeFallos?.avisar(e, 'applyBlendedGenreSettings (relevo)'); }
    }
    if (window.DerivaDeGenero && typeof window.DerivaDeGenero.respetarLaMano === 'function') window.DerivaDeGenero.respetarLaMano();
    conservarLaTonica(st, raizDeAntes);
    if (window.RELEVO_TEMPO_QUE_VIAJA !== false && st.playing === true) { empezarElViajeDeTempo(st, bpmDeAntes); despertarAlVigilante(); }
    if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla();
    if (typeof window.refreshAutoComposerStatus === 'function') {
      window.refreshAutoComposerStatus(`relevo: ${secundario} manda · ${primarioViejo} ${Math.round(blendEspejo * 100)}%`);
    }
    return true;
  }

  // El blend que pone el DEDO (fase de captura: antes de que el manejador del deslizador escriba el
  // estado y aplique la mezcla), para que el reparto contenga el centro hasta el relevo.
  function marcarBlendDelDeslizador(evento) {
    const objetivo = evento.target;
    if (!objetivo || !SLIDERS.includes(objetivo.id) || !window.RepartoDePapeles?.contenerElCentro) return;
    const valor = Number(objetivo.value);
    if (!Number.isFinite(valor)) return;
    window.RepartoDePapeles.contenerElCentro(objetivo.id === 'autoComposerGenreBlend' ? valor : valor / 100);
  }
  document.addEventListener('input', marcarBlendDelDeslizador, true);

  document.addEventListener('change', (evento) => {
    marcarBlendDelDeslizador(evento);
    const objetivo = evento.target;
    if (!objetivo || !SLIDERS.includes(objetivo.id)) return;
    // Tras el handler del propio slider (que ya escribió el estado).
    setTimeout(relevarSiCruzaElCentro, 0);
  }, true);

  // Para sondas y consola, la jam (`relevar` ya, sin esperar a la frase: jam-session.js lo llama en su frontera de
  // etapa) y el empalme del género pedido a mano en run-bar (`sitioDelCambioAMano` / `seguirConOtroGenero`).
  window.__RelevoDeMezcla = { relevarSiCruzaElCentro, relevar, sitioDelCambioAMano, seguirConOtroGenero, pintarSliders, compasesDeEsperaDelBoton, estado: () => ({ relevoPendiente, viajeDeTempo, ultimoAterrizaje, ...(window.HerenciaDelRelevo ? window.HerenciaDelRelevo.estado() : {}) }) };
})();
