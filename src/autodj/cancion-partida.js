/**
 * LA CANCIÓN QUE SE PARTE EN DOS — a mitad se rompe y la segunda parte es otro mundo (2026-12-22).
 * ================================================================================================
 * El usuario: «suena muy bonito pero no acaba de sorprender del todo». Las sorpresas que había duran 1-8 compases sobre
 * una estructura que ya se espera. Aquí la decisión rara es la canción ENTERA, llevada hasta el final:
 *   primera parte  techno de siempre, hasta su pico.
 *   el corte       la máquina se queda sin corriente: el bombo sigue a negras cada vez más flojo mientras el tempo cae a
 *                  tres cuartos y el tema se va deshaciendo sobre el colchón; los dos últimos compases, sin batería.
 *   segunda parte  el MISMO tema a la mitad de velocidad sobre una batería rota y pesada, con el bajo en notas largas que
 *                  se mueve por debajo: la frase no cambia y suena a otra cosa.
 *   el arranque    a mitad del último pico la máquina vuelve a coger velocidad, un tiempo de hueco, y el final va entero a la
 *                  velocidad de la primera parte. (La primera versión no volvía atrás; el usuario, 12-23: «se queda muy
 *                  parado hasta el final, termina como un pelín soso».)
 *
 * UNA DE CADA CINCO, nunca dos seguidas ni la primera de la sesión: en todas sería la fórmula nueva (FB 11-17).
 * Es A PROPÓSITO: la grabación del arnés la declara (`cancionPartida`), para que ninguna vara la «corrija».
 *
 * Este módulo solo dice en qué mundo cae cada compás y qué se toca en él; lo ejecutan los dueños de siempre:
 *   forma → partitura-unica (silueta) y rupturas-de-la-forma (no le mete ni le quita breaks) · tempo → tempo-que-respira ·
 *   batería → schedule-note y drum-phase-mask · bajo → escritores-de-pista · tema → proceso-de-techno ·
 *   gestos → plan-de-cancion.
 *
 * Knob: window.CANCION_PARTIDA = false (nunca) | 'siempre' (todas las canciones de techno, para oírla).
 * Diagnóstico: window.CancionPartida.informe().
 */
(function () {
  'use strict';

  const GENERO = 'techno';
  const UNA_CANCION_DE = 5;
  // Tres cuartos: la corchea con puntillo de antes es la negra de ahora. Otra velocidad, pero emparentada.
  const FACTOR_DE_TEMPO = 0.75;
  // Vuelve pasada de vueltas: algo más rápida que antes de pararse. En la salida afloja a su tempo, para la que viene.
  const FACTOR_DESBOCADO = 1.06;
  const COMPASES_SIN_BATERIA_ANTES_DE_LA_SEGUNDA = 2;
  const SILUETA = ['intro', 'groove', 'build', 'peak', 'break', 'groove', 'peak', 'outro'];

  // Cada canción partida saca una batería: si la segunda parte sonase siempre igual, el oído se la aprendería. Dos
  // compases que se alternan. La caja cae en el 3: es lo que hace que se oiga lento y pesado, no solo más despacio.
  // El bajo entra DETRÁS del bombo, en sus huecos: los dos graves a la vez se taparían.
  const SEGUNDOS_MUNDOS = {
    hundido: {
      bombo: [[0, 7, 10], [0, 3, 10]], bajo: { pasos: [1, 11], duracion: 6 }, armonia: [0, 0, 8, 8],
    },
    cojo: {
      bombo: [[0, 6, 11], [0, 3, 11]], bajo: { pasos: [1, 12], duracion: 5 }, armonia: [0, 0, 5, 8],
    },
    procesion: {
      bombo: [[0, 10], [0, 10, 14]], bajo: { pasos: [1], duracion: 14 }, armonia: [0, 8, 5, 5],
    },
  };
  const NOMBRES_DE_MUNDO = Object.keys(SEGUNDOS_MUNDOS);

  const numeroDeCancion = () => Math.abs(Math.round(Number((window.state || {}).autoComposerSongCounter) || 0));

  // La decisión se toma una vez por canción: si a mitad cambiase (entra un invitado, por ejemplo), la forma y el tempo
  // quedarían contando dos canciones distintas.
  let decision = { clave: null, partida: false };
  function esPartida(generoPedido) {
    const estado = window.state || {};
    const genero = String(generoPedido || estado.autoComposerGenre || '').toLowerCase();
    if (genero !== GENERO || window.CANCION_PARTIDA === false || !window.Semillas) return false;
    const cancion = numeroDeCancion();
    const clave = `${cancion}|${window.CANCION_PARTIDA}`;
    if (decision.clave === clave) return decision.partida;
    const vuelta = Math.floor(cancion / UNA_CANCION_DE);
    const leToca = window.CANCION_PARTIDA === 'siempre'
      || cancion % UNA_CANCION_DE === 1 + window.Semillas.indiceEstable(`${GENERO}|cancion-partida|${vuelta}`, UNA_CANCION_DE - 1);
    const invitado = String(estado.autoComposerSecondaryGenre || 'none').toLowerCase();
    // En una mezcla el tempo es de los dos géneros, y con el candado puesto, del usuario.
    const elTempoEsSuyo = (invitado === 'none' || invitado === genero) && !estado.autoComposerTempoLockEnabled;
    const formaLibre = estado.__songFormElegidaPorUsuario !== true;
    decision = { clave, partida: leToca && elTempoEsSuyo && formaLibre };
    return decision.partida;
  }

  // La frenada dura lo que tarda en oírse: con 16 compases, el bombo seguía ocho más a la velocidad ya caída (medido en
  // las dos primeras canciones). Lo que sobra es para la segunda parte, que es la que tiene que asentarse.
  const COMPASES_DEL_CORTE = 8;
  const COMPASES_DEL_GROOVE_LENTO = 16;
  function ajustarElCorte(secciones, clavesDeFase) {
    const primerPico = clavesDeFase.indexOf('peak');
    const corte = primerPico < 0 ? -1 : clavesDeFase.indexOf('break', primerPico);
    if (corte < 0 || corte >= secciones.length - 1) return secciones;
    const sobra = secciones[corte].bars - COMPASES_DEL_CORTE;
    const ajustadas = secciones.map((seccion) => ({ ...seccion }));
    // Si se queda corto, los pone también la segunda parte, que no baja de dos frases.
    if (secciones[corte + 1].bars + sobra >= 8) {
      ajustadas[corte].bars -= sobra;
      ajustadas[corte + 1].bars += sobra;
    }
    // «Se queda muy parado hasta el final» (el usuario, 12-23): el groove lento llegaba a 24 compases, casi un minuto. Lo
    // que pasa de dos frases es para el último pico, que es donde la máquina vuelve a arrancar.
    const ultimoPico = clavesDeFase.indexOf('peak', corte);
    const deMas = ajustadas[corte + 1].bars - COMPASES_DEL_GROOVE_LENTO;
    if (clavesDeFase[corte + 1] === 'groove' && ultimoPico > corte + 1 && deMas > 0) {
      ajustadas[corte + 1].bars -= deMas;
      ajustadas[ultimoPico].bars += deMas;
    }
    return ajustadas;
  }

  function segundoMundo() {
    return SEGUNDOS_MUNDOS[NOMBRES_DE_MUNDO[window.Semillas.indiceEstable(`${GENERO}|segundo-mundo|${numeroDeCancion()}`, NOMBRES_DE_MUNDO.length)]];
  }

  // EL DESENLACE (12-23, «termina como un pelín soso»): el último pico empieza lento, la máquina vuelve a arrancar y los
  // compases finales van a la velocidad de la primera parte, con su tema entero. La parada se paga aquí.
  function repartoDelUltimoPico(largo) {
    const arranque = Math.min(8, Math.floor(largo / 2));
    const aToda = largo >= 32 ? 16 : Math.min(8, largo - arranque);
    return { lento: Math.max(0, largo - arranque - aToda), arranque };
  }

  /** Dónde cae un compás de la canción (0 = el primero): { parte: 1 | 'corte' | 2 | 'arranque' | 3, fase, dentro, largo }, o null. */
  function situacionEnLaCancion(compasDeLaCancion) {
    if (!esPartida()) return null;
    const fases = window.FormaPorSecciones?.planDeCancion?.()?.__fases;
    if (!Array.isArray(fases)) return null;
    const primerPico = fases.findIndex((fase) => fase.key === 'peak');
    const corte = fases.findIndex((fase, indice) => primerPico >= 0 && indice > primerPico && fase.key === 'break');
    if (corte < 0) return null;
    const indice = fases.findIndex((fase) => compasDeLaCancion >= fase.__bars[0] && compasDeLaCancion < fase.__bars[1]);
    if (indice < 0) return null;
    const [inicio, fin] = fases[indice].__bars;
    const dentro = compasDeLaCancion - inicio;
    const largo = fin - inicio;
    const fase = fases[indice].key;
    if (indice <= corte) return { parte: indice < corte ? 1 : 'corte', fase, dentro, largo };
    const ultimoPico = fases.findIndex((candidata, orden) => orden > corte && candidata.key === 'peak');
    if (ultimoPico < 0 || indice < ultimoPico) return { parte: 2, fase, dentro, largo };
    if (indice > ultimoPico) return { parte: 3, fase, dentro, largo };
    const { lento, arranque } = repartoDelUltimoPico(largo);
    if (dentro < lento) return { parte: 2, fase, dentro, largo: lento };
    if (dentro < lento + arranque) return { parte: 'arranque', fase, dentro: dentro - lento, largo: arranque };
    return { parte: 3, fase, dentro: dentro - lento - arranque, largo: largo - lento - arranque };
  }

  /** Lo mismo para un compás del arreglo (el que usan los clips y el secuenciador). */
  function situacion(compas) {
    if (!esPartida()) return null;
    const reloj = window.getAutoComposerPhaseAtBar?.(compas);
    return reloj ? situacionEnLaCancion(Math.round(reloj.progreso * Math.max(1, reloj.totalBars - 1))) : null;
  }
  // El arranque sigue tocando el tema lento: que vuelva a su velocidad es lo que trae el golpe del final.
  const enLaSegundaParte = (compas) => [2, 'arranque'].includes(situacion(compas)?.parte);

  /** Del arranque al final del último pico: aquí no descansa ninguna capa. */
  const enElDesenlace = (compas) => {
    const sitio = situacion(compas);
    return Boolean(sitio) && sitio.fase === 'peak' && ['arranque', 3].includes(sitio.parte);
  };

  /** Factor de tempo del compás de la canción, o null si la canción no se parte. */
  function factorDeTempo(compasDeLaCancion) {
    const sitio = situacionEnLaCancion(compasDeLaCancion);
    if (!sitio) return null;
    if (sitio.parte === 'corte' || sitio.parte === 2) return FACTOR_DE_TEMPO;
    return sitio.parte === 1 || sitio.fase === 'outro' ? 1 : FACTOR_DESBOCADO;
  }

  // Con SU nivel, sin la ganancia de la sección: medido sonando (12-22), la del break dejaba la frenada en 0,26 —no se
  // oía— y la del groove la segunda parte 6 dB por debajo de la primera, cuando es la que tiene que pesar. El bombo del
  // pico de techno llega a 1,19 con todo aplicado: esa es la referencia.
  const suena = (fuerza) => ({ fuerza, conNivelPropio: true });

  // El charles a contratiempo sigue la primera mitad de la frenada y se apaga antes que el bombo: con el bombo solo desde el
  // primer compás, la máquina no se oía perder fuelle, se oía ya parada (el usuario, 12-28: «muy parado y vacío»).
  function golpeDelCorte(pista, paso, { dentro, largo }) {
    const compasesFrenando = Math.max(1, largo - COMPASES_SIN_BATERIA_ANTES_DE_LA_SEGUNDA);
    if (dentro >= compasesFrenando) return false;
    const avance = dentro / compasesFrenando;
    if (/^kick/.test(pista)) return paso % 4 === 0 ? suena(1.1 - 0.6 * avance) : false;
    if (/^(hihat|hat)/.test(pista)) return paso % 4 === 2 && avance < 0.5 ? suena(0.75 - 1.1 * avance) : false;
    return false;
  }

  // EL CORTE NO SE QUEDA VACÍO (el usuario, 12-28: «le falta un poco de relleno, se queda como muy parado y vacío»). Medido:
  // el corte sacaba la carta de break de la canción, y con «solo percusión» o «filtro al rumble» eran ocho compases sin una
  // sola voz, los dos últimos mudos del todo. Aquí la carta es siempre la misma, porque el corte ya es la idea de la canción:
  // el tema sigue sonando mientras la máquina pierde velocidad —es donde se OYE que frena— sobre el colchón y el sub largo.
  const REGLA_DEL_CORTE = { suenan: ['instrument', 'synth_stab', 'pad', 'bass_synth'], callan: ['chords', 'texture', 'lead', 'arp', 'bass_mid'], bateria: 'toda' };
  const reglaDelCorte = (genero) => (esPartida(genero) ? REGLA_DEL_CORTE : null);

  /** El tema durante el corte (contrato de ProcesoDeTechno.perfilDeFase): se va deshaciendo, de la frase entera a su ancla. */
  function perfilDelTema(compas, perfil) {
    const sitio = situacion(compas);
    if (!sitio || sitio.parte !== 'corte') return perfil;
    const avance = sitio.dentro / Math.max(1, sitio.largo - 1);
    return { ...perfil, golpes: Math.max(1, Math.round(9 - 8 * avance)), alturas: 4, fantasmas: false, octavaEnReencuentro: false, velocidad: Math.round(94 - 32 * avance) };
  }

  /**
   * EL ECO DEL TEMA en la segunda parte: estirado al doble, entre nota y nota quedaba un hueco que nadie ocupaba. Cada nota
   * vuelve tres semicorcheas después, más floja y por el otro lado. Empieza tímido y se asienta: la segunda parte se construye.
   */
  function ecoDelTema(compas) {
    const sitio = situacion(compas);
    if (!sitio || sitio.parte !== 2) return null;
    return { retraso: 3, fuerza: sitio.fase === 'groove' && sitio.dentro < 4 ? 0.34 : 0.48 };
  }

  // La segunda parte también se construye: el charles entra desde el principio y se va doblando, y cada cuatro compases la
  // batería remata. Quieta, sonaba a que la canción se había quedado esperando.
  function golpeDeLaSegundaParte(pista, paso, compas, { fase, dentro, largo }) {
    const mitad = dentro >= Math.floor(largo / 2);
    const enElPico = fase === 'peak';
    const remata = dentro % 4 === 3 && paso >= 12;
    // «La segunda parte se queda un poco floja» (el usuario, 12-23): medido, su groove iba 7 dB por debajo del primer pico,
    // también en el grave. Menos golpes por minuto son menos energía: cada uno tiene que traer más, y el primero, el que más.
    const primerGolpe = fase === 'groove' && dentro === 0 && paso === 0;
    const peso = primerGolpe ? 1.45 : 1.4;
    if (/^kick/.test(pista)) return segundoMundo().bombo[compas % 2].includes(paso) ? suena(paso === 0 ? peso : peso * 0.9) : false;
    if (/^snare/.test(pista)) {
      if (paso === 8) return suena(peso);
      if (remata) return paso !== 13 || mitad ? suena(0.45 + 0.15 * (paso - 12)) : false;
      // Cajas fantasma entre los golpes (12-28, «muy parado y vacío al principio»): a 92 BPM, entre el bombo y la caja del 3
      // cabía un silencio entero. Rozadas, no golpes: el peso sigue siendo del bombo y de la caja.
      if (paso === 5 && dentro >= 2) return suena(0.3);
      return paso === 15 && compas % 2 === 1 ? suena(0.26) : false;
    }
    if (/^clap/.test(pista)) return paso === 8 ? suena(enElPico ? 0.95 : 0.7) : false;
    if (/^(hihat|hat)/.test(pista)) {
      // A corcheas desde el primer compás (antes, solo el contratiempo hasta la mitad: cuatro charles por compás lento).
      if (paso % 4 === 2) return suena(0.8);
      if (paso % 2 === 0) return suena(mitad || enElPico ? 0.45 : 0.36);
      if (paso % 4 === 3) return mitad || enElPico ? suena(0.3) : false;
      return enElPico ? suena(0.3) : false;
    }
    // El resto de la percusión, a corcheas: sus semicorcheas eran las de la primera parte.
    return paso % 2 === 1 ? false : null;
  }

  // LA MÁQUINA VUELVE A ARRANCAR, Y SE DESBOCA («un poco más de locura en el subidón», «le falta algo más al reventar», el
  // usuario, 12-23). Cuatro tramos: blancas · negras · caja de tres en tres contra el bombo de cuatro · ametralladora. En el
  // último compás se va el grave y luego TODO: antes solo callaba la batería, así que no había vacío que reventar.
  const PASOS_DEL_VACIO = 8;
  const estaEnElVacio = (sitio, paso) => sitio.parte === 'arranque' && sitio.dentro === sitio.largo - 1 && paso >= window.STEPS - PASOS_DEL_VACIO;
  function golpeDelArranque(pista, paso, sitio) {
    const { dentro, largo } = sitio;
    if (estaEnElVacio(sitio, paso)) return false;
    const avance = (dentro + paso / window.STEPS) / Math.max(1, largo);
    const tramo = Math.floor(4 * dentro / Math.max(1, largo));
    const ultimo = dentro === largo - 1;
    if (/^kick/.test(pista)) return !ultimo && paso % [8, 4, 4, paso < 8 ? 2 : 1][tramo] === 0 ? suena(1 + 0.35 * avance) : false;
    if (/^snare/.test(pista)) {
      if (tramo === 0) return paso === 8 ? suena(1.2) : false;
      // El tres contra cuatro cuenta desde que empieza el tramo, sin volver al uno en cada compás: por eso marea.
      const pasoDelArranque = dentro * window.STEPS + paso;
      const cae = tramo === 1 ? paso % 8 === 4 : (tramo === 2 ? pasoDelArranque % 3 === 0 : true);
      return cae ? suena((paso % 4 === 0 ? 0.5 : 0.35) + 0.65 * avance) : false;
    }
    if (/^clap/.test(pista)) return paso % (tramo === 3 ? 4 : 8) === (tramo === 3 ? 0 : 4) ? suena(0.5 + 0.5 * avance) : false;
    if (/^(hihat|hat)/.test(pista)) return paso % 4 === 2 ? suena(0.85) : (avance >= 0.5 || paso % 2 === 0 ? suena(0.4) : false);
    return null;
  }

  /** El tema se atasca al subir, como un disco pillado: cada cuántos pasos repite, hasta cuál y si salta de octava. */
  function atascoDelTema(compas) {
    const sitio = situacion(compas);
    if (!sitio || sitio.parte !== 'arranque' || sitio.dentro < sitio.largo / 2) return null;
    const ultimo = sitio.dentro === sitio.largo - 1;
    const enElUltimoCuarto = sitio.dentro >= sitio.largo * 0.75;
    return { cada: ultimo ? 1 : (enElUltimoCuarto ? 2 : 3), hasta: ultimo ? window.STEPS - PASOS_DEL_VACIO : window.STEPS,
      octavaArriba: enElUltimoCuarto, fuerza: 84 + Math.round(36 * sitio.dentro / sitio.largo) };
  }

  /** ¿Calla esta capa en este paso? El grave se va dos compases antes de la caída; en el vacío, todas. */
  function capaCalla(pista, pasoAbsoluto) {
    const paso = ((pasoAbsoluto % window.STEPS) + window.STEPS) % window.STEPS;
    const sitio = situacion(Math.floor(pasoAbsoluto / window.STEPS));
    if (!sitio || sitio.parte !== 'arranque') return false;
    if (estaEnElVacio(sitio, paso)) return true;
    return sitio.dentro >= sitio.largo - 2 && /^(bass|sub|pad|texture)/.test(pista);
  }

  /** Lo que no es nota, una vez por compás desde run-bar: el barrido que sube hasta el vacío, y el golpe de la caída. */
  function efectosDelDesenlace(compas) {
    const sitio = situacion(compas);
    const contexto = window.audioCtx;
    if (!sitio || !contexto || !window.RejillaDelCompas) return;
    const inicio = window.RejillaDelCompas.instante(contexto);
    const segundosPorCompas = 240 / (Number((window.state || {}).bpm) || 140);
    if (sitio.parte === 'arranque' && sitio.largo - sitio.dentro === 4) {
      // Tres compases y medio, algo más cortos cada uno porque el tempo sigue subiendo: que muera antes del vacío, no en él.
      window.triggerEdmRiser?.(segundosPorCompas * 3.2, inicio);
    }
    if (sitio.parte === 3 && sitio.fase === 'peak' && sitio.dentro === 0) {
      window.triggerEdmImpact?.(inicio);
      window.triggerCrashCymbal?.(inicio, 1.2);
    }
    if (sitio.parte === 3 && sitio.fase === 'peak' && sitio.dentro === 4) window.triggerCrashCymbal?.(inicio, 0.9);
  }

  // LA CAÍDA: los primeros compases de vuelta a la velocidad traen la batería entera. La máscara del pico los dejaba solo con
  // el bombo (medido, 12-23), justo donde toda la canción estaba apuntando. Después manda otra vez el patrón de la cara.
  const COMPASES_DE_LA_CAIDA = 8;
  const esLaCaida = (sitio) => Boolean(sitio) && sitio.parte === 3 && sitio.fase === 'peak' && sitio.dentro < COMPASES_DE_LA_CAIDA;
  function golpeDeLaCaida(pista, paso) {
    if (/^kick/.test(pista)) return paso % 4 === 0 ? suena(1.4) : null;
    if (/^clap/.test(pista)) return paso % 8 === 4 ? suena(1.2) : null;
    if (/^snare/.test(pista)) return paso % 8 === 4 ? suena(1) : null;
    if (/^(hihat|hat)/.test(pista)) return paso % 4 === 2 ? suena(1) : (paso % 2 === 0 ? suena(0.45) : null);
    return null;
  }

  /**
   * Contrato de BarajaDeBuilds.golpe: false calla, { fuerza } suena aunque el patrón no lo pida, null deja el
   * patrón. `conNivelPropio`: schedule-note no le aplica la ganancia de la sección.
   */
  function golpe(pistaPedida, pasoPedido, pasoAbsoluto) {
    if (!Number.isFinite(Number(pasoAbsoluto))) return null;
    const compas = Math.floor(Number(pasoAbsoluto) / window.STEPS);
    const sitio = situacion(compas);
    if (!sitio || sitio.parte === 1 || (sitio.parte === 3 && !esLaCaida(sitio))) return null;
    const pista = String(pistaPedida || '').toLowerCase();
    const paso = Math.round(Number(pasoPedido) || 0);
    if (sitio.parte === 3) return golpeDeLaCaida(pista, paso);
    if (sitio.parte === 'corte') return golpeDelCorte(pista, paso, sitio);
    return sitio.parte === 'arranque' ? golpeDelArranque(pista, paso, sitio) : golpeDeLaSegundaParte(pista, paso, compas, sitio);
  }

  /** ¿La batería de este paso ya la decide `golpe`? Entonces las máscaras por fase no opinan. */
  function mandaEnLaBateria(pasoAbsoluto) {
    if (!Number.isFinite(Number(pasoAbsoluto))) return false;
    const sitio = situacion(Math.floor(Number(pasoAbsoluto) / window.STEPS));
    return Boolean(sitio) && sitio.parte !== 1 && (sitio.parte !== 3 || esLaCaida(sitio));
  }

  const compasQueSuena = () => Math.floor((Number((window.state || {}).playbackStepCounter) || 0) / window.STEPS);

  /**
   * EL BOMBO LENTO LLEVA COLA (12-23, «la segunda parte se queda un poco floja»). La fuerza no podía arreglarlo: el bombo
   * del pico ya toca el techo de trigger-kick (1,3), así que pedir más no sonaba más. Lo que faltaba era cuerpo: con la
   * cola corta del techno a negras, a 92 BPM quedaba un golpe seco y mucho vacío detrás.
   */
  function bomboConCola(caracter) {
    if (!caracter || situacion(compasQueSuena())?.parte !== 2) return caracter;   // en el arranque los golpes se aprietan: la cola los empastaría
    return { ...caracter, decayMul: (caracter.decayMul || 1) * 2.2, subMul: (caracter.subMul || 1) * 1.3 };
  }

  /** La pegada por fase del compás que viene: el groove de la segunda parte pega como un pico, no como un groove. */
  const pegadaDeLaFase = (clave, pegada, pegadaDelPico) => (clave === 'groove' && enLaSegundaParte(compasQueSuena() + 1) ? pegadaDelPico : pegada);

  /** La figura del bajo de la segunda parte (contrato de TechnoPorCara.figuraDelBajo), o null. */
  function figuraDelBajo(compas) {
    if (!enLaSegundaParte(compas)) return null;
    const { pasos, duracion } = segundoMundo().bajo;
    return { groove: pasos, build: pasos, pico: pasos, velocidad: 118, medios: 0.92, duracion: { groove: duracion, build: duracion, pico: duracion } };
  }

  /**
   * EL SUELO SE MUEVE Y LA FRASE NO. Las voces de techno van clavadas a la tónica y la quinta (ProcesoDeTechno.clavarAPedal);
   * con el bajo en la sexta menor o en la cuarta, esas mismas dos notas pasan a ser otro acorde. La cara con melodía trae
   * su progresión, y ahí el bajo sigue a los acordes.
   */
  function raizDelBajo(compas, raizDelCompas) {
    if (!enLaSegundaParte(compas) || window.ProcesoDeTechno?.caraConMelodia?.()) return raizDelCompas;
    const estado = window.state || {};
    const tonica = Number(estado.autoComposerPhraseRoot);
    if (!Number.isFinite(tonica)) return raizDelCompas;
    const grados = typeof window.gradosArmonicosVivos === 'function' ? window.gradosArmonicosVivos('cancion-partida') : null;
    const estaEnLaEscala = (intervalo) => Array.isArray(grados) && grados.some((grado) => ((Number(grado) % 12) + 12) % 12 === intervalo);
    const intervalo = segundoMundo().armonia[compas % 4];
    return tonica + (Number(estado.autoComposerKeyShift) || 0) + (estaEnLaEscala(intervalo) ? intervalo : 0);
  }

  /** Los gestos planeados para un pico a negras (redobles, rupturas) no caben en el corte ni en la segunda parte. */
  function quitarGestos(eventos) {
    if (!esPartida() || !Array.isArray(eventos)) return;
    for (let indice = eventos.length - 1; indice >= 0; indice -= 1) {
      if (mandaEnLaBateria(eventos[indice].bar * window.STEPS)) eventos.splice(indice, 1);
    }
  }

  function informe() {
    const partida = esPartida();
    return { partida, mundo: partida ? NOMBRES_DE_MUNDO.find((nombre) => SEGUNDOS_MUNDOS[nombre] === segundoMundo()) : null,
      fases: partida ? (window.FormaPorSecciones?.planDeCancion?.()?.__fases || []).map((fase) => `${fase.key} ${fase.__bars.join('-')}`) : [] };
  }

  window.CancionPartida = {
    SILUETA, esPartida, ajustarElCorte, enLaSegundaParte, enElDesenlace, factorDeTempo, golpe, mandaEnLaBateria, figuraDelBajo, raizDelBajo, bomboConCola, pegadaDeLaFase, atascoDelTema, reglaDelCorte, perfilDelTema, ecoDelTema, capaCalla, efectosDelDesenlace, quitarGestos, informe,
  };
})();
