/**
 * JAM SESSION — una banda que se va turnando: cada músico toca su género y la canción se le va
 * pasando poco a poco (2026-11-09, el usuario: «una banda de músicos que se van turnando y cada uno
 * hace el género que más le gusta adaptándose a la canción que se compone en el momento» y, sobre si
 * cambia solo el solista o también la base, «cambia todo progresivamente»).
 * ============================================================================
 * UN TURNO, POR ETAPAS (cada una COMPASES_POR_ETAPA compases). Suena A; entra el músico B:
 *   solista  · B toma la VOZ con su generador, su instrumento y sus manos, sobre la armonía y la
 *              base de A: se adapta a la canción que ya suena.
 *   color    · + la capa (pad/arp) de B: el colchón empieza a hablar su idioma.
 *   armonia  · + la escala y la progresión de B, y su percusión de mano.
 *   base     · el RELEVO (relevo-de-mezcla.js): B pasa a llevar batería, bajo, kit y pistas, sin canción
 *              nueva, en la misma tónica y con el tempo viajando 8 compases. A se queda acompañando
 *              con su color (percusión, bordón) mientras se va.
 *   propio   · B solo, en su terreno (dos etapas): el respiro antes del siguiente.
 * Y el siguiente músico es un VECINO del que suena (tempo, carácter): funk → reggae → ska…, como un
 * set de DJ tocado por una banda. Por eso no se sortea entre los 74 géneros: un sitar después de
 * un 303 es el «circo» que ya se oyó en la fusión del 10-29.
 *
 * QUIÉN DECIDE QUÉ. Este director no escribe notas ni elige timbres: solo dice en qué etapa va el
 * turno. El reparto de papeles (reparto-de-papeles.js) pregunta aquí y da cada papel al género que
 * toca; el relevo cambia la base por el camino de siempre. Cero escritores nuevos de notas.
 *
 * Arranque: «🎷 Jam session» en el selector de estilo (abre un músico sorteado), window.JamSession.empezar(['funk',
 * 'reggae']) o el enlace ?jam=funk,reggae (al darle al play). Si la
 * cadena se acaba, sigue con vecinos. Cualquier género elegido a mano la para.
 * Knobs: window.JAM_COMPASES_POR_ETAPA (4).
 * Diagnóstico: window.JamSession.estado().
 */
(function () {
  'use strict';

  const ETAPAS = Object.freeze(['solista', 'color', 'armonia', 'base', 'propio', 'propio']);
  const COMPASES_POR_ETAPA_DE_FABRICA = 4;
  // El blend mientras B está entrando: lo leen los consumidores que no pasan por el reparto (fusión de
  // genre-fusion, balance de volumen). Por debajo del centro: la base sigue siendo A hasta el relevo.
  const BLEND_MIENTRAS_ENTRA = 0.35;
  // Justo por encima del centro: lo que el relevo pide para dar el pulso al secundario.
  const BLEND_PARA_EL_RELEVO = 0.6;
  // Cuánto alma entra en cada etapa (lo leen el tempo de genre-blend, el balance y la percusión del alma).
  const ALMA_POR_ETAPA = Object.freeze({ solista: 0.3, color: 0.5, armonia: 0.7, base: 0.3 });
  // Qué niveles del reparto alcanza el alma en cada etapa. No son acumulativos como en la mezcla: aquí la
  // VOZ llega la primera (es el solista quien abre el turno). En «base» el alma ya es el músico que se va.
  const NIVELES_POR_ETAPA = Object.freeze({
    solista: ['voz'],
    color: ['voz', 'color'],
    armonia: ['voz', 'color', 'escala'],
    base: ['color'],
  });
  const MEMORIA_DE_MUSICOS = 4;

  // Los vecinos de cada género: con quién puede compartir escenario sin que el relevo suene a salto. Solo
  // mundos tocados por personas (CaracterDeGenero «cálido»), por cercanía de tempo y de familia.
  const VECINOS = Object.freeze({
    funk: ['soul', 'funkrock', 'reggae', 'jazz', 'disco', 'afrobeats', 'latin', 'hiphop'],
    soul: ['funk', 'rnb', 'gospel', 'blues', 'jazz'],
    rnb: ['soul', 'hiphop', 'funk'],
    gospel: ['soul', 'blues'],
    blues: ['rock', 'soul', 'jazz', 'country', 'funkrock', 'gospel'],
    jazz: ['blues', 'soul', 'bossanova', 'latin', 'funk'],
    rock: ['blues', 'hardrock', 'funkrock', 'punk', 'country'],
    hardrock: ['rock', 'funkrock', 'blues'],
    funkrock: ['funk', 'rock', 'hardrock'],
    punk: ['ska', 'rock'],
    reggae: ['ska', 'funk', 'afrobeats', 'hiphop', 'latin'],
    ska: ['reggae', 'punk', 'latin', 'balkan'],
    latin: ['salsa', 'bossanova', 'funk', 'afrobeats', 'reggae'],
    salsa: ['latin', 'jazz', 'afrobeats'],
    bossanova: ['jazz', 'latin', 'soul'],
    afrobeats: ['funk', 'reggae', 'latin'],
    hiphop: ['funk', 'soul', 'reggae', 'rnb'],
    disco: ['funk', 'soul'],
    country: ['blues', 'rock', 'celtic'],
    celtic: ['country', 'balkan'],
    balkan: ['ska', 'celtic', 'arabic'],
    arabic: ['balkan', 'indian'],
    indian: ['arabic'],
  });

  // QUIÉN ABRE al elegir «jam» en el selector (11-19): los mundos de banda con vecindad ancha. India (un vecino) o
  // árabe (dos) abrían y la jam se quedaba un buen rato yendo y viniendo entre los dos antes de llegar a una banda.
  const ABREN_LA_JAM = Object.freeze(['funk', 'soul', 'blues', 'jazz', 'reggae', 'rock', 'latin', 'ska', 'funkrock', 'afrobeats', 'bossanova', 'salsa', 'hiphop']);
  // Fases de la canción en que la banda se recoge (break) o se despide (outro): el reloj del turno se para. Medido 11-09:
  // compases mudos en mitad de un turno eran el break; el solista entraba y nadie lo oía.
  const FASES_DE_PAUSA = new Set(['break', 'outro']);
  const COMPASES_DE_FRASE = 4;

  let dirige = false;
  let cadenaPedida = [];        // los músicos que se pidieron, en orden (el primero es el que abre)
  let indiceDeCadena = 0;
  let turno = null;             // { saliente, entrante, compasDeInicio }
  let compasDeArranque = null;  // compás absoluto en que empezó la jam (el primero toca solo antes del turno 1)
  let ultimoCompas = null;
  let etapaVigente = null;
  let relevandoYo = false;      // el relevo entra por el setter manual: que no nos retire
  let vecesElegida = 0;         // cuántas veces se eligió «jam» en el selector (sal del sorteo de quién abre)
  const recientes = [];
  const diario = [];            // [{ compas, etapa, primario, secundario }] para sondas

  function compasesPorEtapa() {
    const pedidos = Math.round(Number(window.JAM_COMPASES_POR_ETAPA));
    return Number.isFinite(pedidos) && pedidos >= 1 ? pedidos : COMPASES_POR_ETAPA_DE_FABRICA;
  }

  function existe(genero) {
    const todos = window.AUTO_COMPOSER_ALL_GENRES;
    return Boolean(genero) && (!Array.isArray(todos) || todos.includes(genero));
  }

  function normalizar(genero) { return String(genero || '').toLowerCase().replace(/\s+/g, ''); }

  // Azar sembrado (F5.2), como el director de fusión: el enlace ?n= reproduce la jam.
  function tirada() {
    const estado = window.state || {};
    const sal = window.Semillas && typeof window.Semillas.salDeLaSesion === 'function' ? window.Semillas.salDeLaSesion() : '';
    const azar = window.Semillas && typeof window.Semillas.azar === 'function'
      ? window.Semillas.azar('jam-session', Number(estado.autoComposerSongCounter) || 0, `musico:${recientes.length}:${indiceDeCadena}${sal}`)
      : Math.random;
    return azar();
  }

  /** El siguiente músico: el de la cadena pedida si queda; si no, un vecino del que suena que no haya tocado hace poco. */
  function siguienteMusico(delQueSuena) {
    while (indiceDeCadena < cadenaPedida.length) {
      const pedido = cadenaPedida[indiceDeCadena];
      indiceDeCadena += 1;
      if (existe(pedido) && pedido !== delQueSuena) return pedido;
    }
    const vecinos = (VECINOS[delQueSuena] || Object.keys(VECINOS)).filter((genero) => existe(genero) && genero !== delQueSuena);
    if (!vecinos.length) return null;
    const frescos = vecinos.filter((genero) => !recientes.includes(genero));
    const candidatos = frescos.length ? frescos : vecinos;
    return candidatos[Math.min(candidatos.length - 1, Math.floor(tirada() * candidatos.length))];
  }

  function recordar(genero) {
    recientes.unshift(genero);
    recientes.length = Math.min(recientes.length, MEMORIA_DE_MUSICOS);
  }

  function precargar(genero) {
    if (typeof window.precargarBancosDelGeneroPendiente !== 'function') return;
    try { window.precargarBancosDelGeneroPendiente(genero); } catch (e) { window.RedDeFallos?.avisar(e, 'JamSession.precarga'); }
  }

  function aplicarMezcla() {
    try { if (typeof window.applyBlendedGenreSettings === 'function') window.applyBlendedGenreSettings(); } catch (e) { window.RedDeFallos?.avisar(e, 'JamSession.mezcla'); }
    try { if (typeof window.pintarRotuloDeMezcla === 'function') window.pintarRotuloDeMezcla(); } catch (e) { window.RedDeFallos?.avisar(e, 'JamSession.rotulo'); }
  }

  function avisar(texto) {
    if (typeof window.autoDjLog === 'function') window.autoDjLog(` Jam: ${texto}`);
    if (typeof window.refreshAutoComposerStatus === 'function') window.refreshAutoComposerStatus(`jam: ${texto}`);
  }

  function compasAbsoluto() {
    const estado = window.state || {};
    const pasos = Number(window.STEPS) || 16;
    const absoluto = Number.isFinite(Number(estado.autoComposerTransportAbsoluteStep))
      ? Number(estado.autoComposerTransportAbsoluteStep) : (Number(estado.playbackStepCounter) || 0);
    return Math.floor(Math.max(0, absoluto) / pasos);
  }

  // --- las etapas -------------------------------------------------------------------------------
  function entraElSolista() {
    const estado = window.state;
    window.SegundoGenero.fijar(estado, turno.entrante);
    estado.autoComposerGenreBlend = BLEND_MIENTRAS_ENTRA;
    try { window.RepartoDePapeles?.contenerElCentro?.(null); } catch (e) { window.RedDeFallos?.avisar(e, 'JamSession.centro'); }
    aplicarMezcla();
    reescribirLaPistaDelSolista();
    avisar(`${turno.entrante} toma el solo sobre ${turno.saliente}`);
  }

  /**
   * LO YA ESCRITO SE REESCRIBE AL ENTRAR EL SOLISTA (2026-11-19). Los clips se componen compases por delante: en reggae la
   * pista del solista llevaba escritos vacíos los compases de su turno (el plan de capas la tenía descansando) y el
   * invitado no tocaba hasta el clip siguiente, o nada. Se recomponen ya los clips de esa pista que suenan en el turno.
   * Fuera del secuenciador (temporizador): componer es síncrono y dentro del paso sería un tirón en el audio.
   */
  function reescribirLaPistaDelSolista() {
    reescribirLoQueViene(window.RepartoDePapeles?.pistaDeVozDe?.(normalizar(window.state?.autoComposerGenre)), ETAPAS.length * compasesPorEtapa());
  }

  /** Recompone ya los clips de `pista` que suenan en los próximos `compases` (lo escrito por delante con otro reparto). */
  function reescribirLoQueViene(pista, compases) {
    if (!pista || typeof window.getClipsForTrack !== 'function' || typeof window.refreshAutoDjManagedClipMidi !== 'function') return;
    setTimeout(() => {
      try {
        const clips = (window.getClipsForTrack(pista) || []).filter((clip) => clip && clip.midiClipId
          && !(typeof window.esClipReescribiblePorElMotor === 'function' && !window.esClipReescribiblePorElMotor(clip)));
        if (!clips.length) return;
        // El arreglo da vueltas (como en dirigir-la-banda.js): los clips del turno, contados desde donde va el arreglo.
        const acabaEn = (clip) => (Number(clip.startBar) || 0) + Math.max(1, Number(clip.durationBars) || 1);
        const largoDelArreglo = Math.max(1, ...clips.map(acabaEn));
        const ahora = compasAbsoluto() % largoDelArreglo;
        const distancia = (clip) => (acabaEn(clip) > ahora ? Math.max(0, (Number(clip.startBar) || 0) - ahora)
          : largoDelArreglo + (Number(clip.startBar) || 0) - ahora);
        clips.filter((clip) => distancia(clip) <= compases).forEach((clip) => window.refreshAutoDjManagedClipMidi(clip));
      } catch (e) { window.RedDeFallos?.avisar(e, 'JamSession: reescribir lo que viene'); }
    }, 0);
  }

  function relevarLaBase() {
    const estado = window.state;
    const relevo = window.__RelevoDeMezcla;
    if (!relevo || typeof relevo.relevar !== 'function') return;
    estado.autoComposerGenreBlend = BLEND_PARA_EL_RELEVO;
    relevandoYo = true;
    try { relevo.relevar(); } catch (e) { window.RedDeFallos?.avisar(e, 'JamSession.relevo'); } finally { relevandoYo = false; }
    avisar(`${turno.entrante} lleva ya la banda · ${turno.saliente} se despide`);
  }

  function quedaSoloElQueToca() {
    const estado = window.state;
    if (String(estado.autoComposerSecondaryGenre || 'none') !== 'none') {
      // La pista donde rasgueaba el que se despide (CapasDelAlma), antes de soltarlo: lo escrito por delante llevaría
      // su acompañamiento al «propio» de la base nueva.
      const pistaDeLaDespedida = window.CapasDelAlma?.pistaDeColorDe?.(normalizar(estado.autoComposerGenre));
      window.SegundoGenero.fijar(estado, 'none');
      estado.autoComposerGenreBlend = 0;
      aplicarMezcla();
      reescribirLoQueViene(pistaDeLaDespedida, 2 * compasesPorEtapa());
    }
  }

  function empezarTurno(compas) {
    const estado = window.state;
    const queSuena = normalizar(estado.autoComposerGenre);
    const entrante = siguienteMusico(queSuena);
    if (!entrante) { turno = null; return; }
    recordar(entrante);
    // compasesTocados: el reloj del turno, que solo corre en compases que suenan (ver enPausa).
    turno = { saliente: queSuena, entrante, compasDeInicio: compas, compasesTocados: 0 };
  }

  // --- el turno va con la canción (11-19) ----------------------------------------------------------
  // La fase del compás que se va a componer: alCompas corre antes de que run-bar publique la de este compás, así
  // que la buena es la que el compás anterior anunció como siguiente.
  function faseDelCompas() {
    const estado = window.state || {};
    return String(estado.autoComposerNextMacroPhase || estado.autoComposerMacroPhase || '');
  }
  function enPausa() { return FASES_DE_PAUSA.has(faseDelCompas()); }
  /** ¿Empieza frase de la canción en este compás? Con el mismo reloj que cuadra las fases (apply-macro-structure). */
  function empiezaFrase(compas) {
    const estado = window.state || {};
    const largoDelCiclo = Number(estado.autoComposerEffectiveCycleBars);
    const finDelCiclo = Number(estado.autoComposerCycleEndBarAbs);
    if (!Number.isFinite(largoDelCiclo) || !Number.isFinite(finDelCiclo) || largoDelCiclo < 1) return compas % COMPASES_DE_FRASE === 0;
    const compasDeLaCancion = largoDelCiclo - 1 - (finDelCiclo - compas);
    return ((compasDeLaCancion % COMPASES_DE_FRASE) + COMPASES_DE_FRASE) % COMPASES_DE_FRASE === 0;
  }
  /** Un turno nuevo (el solista que entra) solo arranca en frontera de frase y con la banda tocando. */
  function puedeEntrarOtro(compas) { return !enPausa() && empiezaFrase(compas); }

  /**
   * LA ESCALA DEL INVITADO EN «ARMONÍA» (2026-11-19, medido: ska → funk, la dórica de funk no llegaba hasta el relevo).
   * El reparto le daba la escala al invitado, pero solo la lee el sorteo de canción nueva y el relevo no lo es: la
   * escala de la canción (que run-bar restaura en cada frase) seguía siendo la de la base. Se pone la escala firma
   * del invitado como escala de la canción, por el setter que limpia lo escrito en la anterior. La tónica no se toca.
   * Los géneros de maqam (árabe, India) traen su afinación con el género base, no como invitados: se quedan fuera.
   */
  function ponerLaEscalaDelInvitado() {
    const estado = window.state;
    if (!turno || !estado || typeof window.setAutoComposerScale !== 'function') return;
    if (window.MaqamTuning?.getGenreMaqamName?.(turno.entrante)) return;
    if (window.MaqamTuning?.getGenreMaqamName?.(normalizar(estado.autoComposerGenre))) return;
    const perfil = (window.AUTO_COMPOSER_MELODY_PROFILES || {})[turno.entrante];
    const escala = perfil && Array.isArray(perfil.preferredScales) ? perfil.preferredScales[0] : null;
    if (!escala || !(window.AUTO_COMPOSER_SCALE_MAP || {})[escala]) return;
    estado.autoComposerSongScale = escala;
    if (estado.autoComposerScale !== escala) window.setAutoComposerScale(escala);
  }

  function alEntrarEnEtapa(etapa) {
    if (etapa === 'armonia') ponerLaEscalaDelInvitado();
    if (etapa === 'solista') entraElSolista();
    else if (etapa === 'base') relevarLaBase();
    else if (etapa === 'propio') quedaSoloElQueToca();
    else aplicarMezcla();   // color, armonía: el reparto cambia de dueño; la mezcla se reaplica con él
  }

  /** Una vez por compás (run-bar, antes de componerlo). */
  function alCompas() {
    if (!dirige || !window.state) return;
    const compas = compasAbsoluto();
    if (compas === ultimoCompas) return;
    // Un play reinicia la cuenta: la jam sigue desde donde está, contando desde aquí.
    if (ultimoCompas !== null && compas < ultimoCompas) compasDeArranque = compas;
    ultimoCompas = compas;
    const largoDeEtapa = compasesPorEtapa();
    // El que abre toca solo las etapas «propio» antes del primer turno; entretanto se precarga al primer invitado.
    // El turno siguiente espera, en su «propio», a una frontera de frase con la banda tocando.
    const turnoAcabado = turno && turno.compasesTocados >= ETAPAS.length * largoDeEtapa;
    if (!turno || turnoAcabado) {
      const yaTocoSolo = turno || compas - compasDeArranque >= 2 * largoDeEtapa;
      if (!yaTocoSolo || !puedeEntrarOtro(compas)) { etapaVigente = 'propio'; anotar(compas); return; }
      empezarTurno(compas);
      if (!turno) { anotar(compas); return; }
      etapaVigente = null;
    }
    // Break u outro: la etapa se queda donde está y el reloj del turno no corre (el solista no gasta su turno callado).
    if (enPausa()) { anotar(compas); return; }
    const indiceDeEtapa = Math.min(ETAPAS.length - 1, Math.floor(turno.compasesTocados / largoDeEtapa));
    turno.compasesTocados += 1;
    const etapa = ETAPAS[indiceDeEtapa];
    // Precarga del siguiente invitado al empezar el respiro: ocho compases para bajar sus samples.
    if (etapa === 'propio' && etapaVigente !== 'propio' && indiceDeCadena >= cadenaPedida.length) {
      const probable = (VECINOS[normalizar(window.state.autoComposerGenre)] || []).find((genero) => existe(genero) && !recientes.includes(genero));
      if (probable) precargar(probable);
    } else if (etapa === 'propio' && etapaVigente !== 'propio' && cadenaPedida[indiceDeCadena]) {
      precargar(cadenaPedida[indiceDeCadena]);
    }
    if (etapa !== etapaVigente) {
      etapaVigente = etapa;
      alEntrarEnEtapa(etapa);
    }
    anotar(compas);
  }

  function anotar(compas) {
    const estado = window.state || {};
    diario.push({ compas, etapa: etapaVigente, fase: faseDelCompas(), frase: empiezaFrase(compas), primario: estado.autoComposerGenre, secundario: estado.autoComposerSecondaryGenre });
    if (diario.length > 512) diario.splice(0, diario.length - 512);
  }

  // --- lo que pregunta el reparto de papeles --------------------------------------------------------
  /**
   * La etapa y los dos músicos, o null si la jam no dirige o no hay nadie entrando (etapa «propio»).
   * Antes del relevo la base es el que suena y el alma el que entra; en «base» ya es al revés.
   */
  function papeles() {
    if (!dirige || !turno || !etapaVigente || etapaVigente === 'propio') return null;
    const estado = window.state || {};
    const primario = normalizar(estado.autoComposerGenre);
    const secundario = normalizar(estado.autoComposerSecondaryGenre);
    if (!secundario || secundario === 'none' || secundario === primario) return null;
    return {
      etapa: etapaVigente,
      base: primario,
      alma: secundario,
      cantidadDeAlma: ALMA_POR_ETAPA[etapaVigente] || 0,
      niveles: NIVELES_POR_ETAPA[etapaVigente] || [],
      // Quién toca cada papel: la voz es del que entra desde el primer compás del turno; la capa desde
      // «color»; la escala y la progresión desde «armonía». Tras el relevo, todo es de la base nueva… menos la capa:
      // LA DESPEDIDA (2026-11-20, medido ska → balcánica: la guitarra, el órgano y las teclas del ska se iban en el
      // mismo compás del relevo; sonaba a corte). En «base» el que se va sigue rasgueando su acompañamiento cuatro
      // compases sobre la armonía de la base nueva (CapasDelAlma), como el guitarrista que se baja tocando.
      voz: etapaVigente === 'base' ? primario : secundario,
      capa: (etapaVigente === 'color' || etapaVigente === 'armonia' || etapaVigente === 'base') ? secundario : primario,
      armonia: etapaVigente === 'armonia' ? secundario : primario,
    };
  }

  // --- la pista del solista -------------------------------------------------------------------------
  // EL SOLISTA NECESITA DÓNDE CANTAR (medido 11-09 con el arnés). La voz del que entra va a la pista de voz de la
  // base (RepartoDePapeles.pistaDeVozDe), y no todas las bases la tienen de verdad: el ska no tiene ni `lead` ni
  // `guitar_lead` (la voz caía en un `instrument` que no existe: 0 notas), y en el reggae `guitar_lead` es la de los
  // adornos (1-3 notas cada dos compases: el solista de ska apenas asomaba). Mientras canta el invitado, esas bases
  // ganan una pista `lead`; se va con el relevo, cuando la base nueva trae la suya.
  const BASES_DE_VOZ_DE_ADORNO = new Set(['reggae']);
  function necesitaPistaDelSolista(ids, generoDeLaBase) {
    if (ids.has('lead')) return false;
    if (BASES_DE_VOZ_DE_ADORNO.has(generoDeLaBase)) return true;
    return !ids.has('guitar_lead') && !ids.has('melody') && !ids.has('instrument');
  }
  function conPistaDelSolista(pistas, genreKey) {
    const jam = papeles();
    if (!Array.isArray(pistas) || !jam || jam.voz === jam.base || normalizar(genreKey) !== jam.base) return pistas;
    const ids = new Set(pistas.map((pista) => String((pista && pista.id) || '').toLowerCase()));
    if (!necesitaPistaDelSolista(ids, jam.base)) return pistas;
    return pistas.concat([{ id: 'lead', name: 'Solista (jam)', type: 'synth' }]);
  }

  /**
   * ¿Es esta la pista donde canta el invitado ahora mismo? (antes del relevo: la pista de voz de la base). El
   * enrutador (refresh-managed-clip-midi) la marca como frase plena: la orquestación de banda callaba la voz fuera del
   * estribillo (SectionGate lead-off en verso y groove; medido, el invitado de ska 0 notas en 12 compases sobre
   * reggae). En la jam, el que tiene el turno es el protagonista todo el turno.
   */
  function esLaPistaDelSolista(trackId) {
    const jam = papeles();
    if (!jam || jam.voz === jam.base || !window.RepartoDePapeles) return false;
    return String(trackId || '').toLowerCase() === window.RepartoDePapeles.pistaDeVozDe(jam.base);
  }

  // --- arranque y salida -------------------------------------------------------------------------
  /** Pone la jam a dirigir con `abre` tocando y `cadena` como los músicos pedidos detrás. No toca el género. */
  function prepararArranque(abre, cadena) {
    const estado = window.state;
    cadenaPedida = cadena.slice();
    indiceDeCadena = 0;
    recientes.length = 0;
    diario.length = 0;
    recordar(abre);
    turno = null;
    etapaVigente = null;
    ultimoCompas = null;
    // El director de fusión y la jam no pueden mandar a la vez en el trío de género.
    try { window.DirectorDeFusion?.salir?.(); } catch (e) { window.RedDeFallos?.avisar(e, 'JamSession.fusion'); }
    window.SegundoGenero?.fijar?.(estado, 'none');
    estado.autoComposerGenreBlend = 0;
    dirige = true;
    compasDeArranque = compasAbsoluto();
    if (cadenaPedida[0]) precargar(cadenaPedida[0]);
    avisar(`abre ${abre}${cadenaPedida.length ? ' · luego ' + cadenaPedida.join(', ') : ''}`);
  }

  function empezar(cadena) {
    const lista = (Array.isArray(cadena) ? cadena : String(cadena || '').split(','))
      .map(normalizar).filter(existe);
    const estado = window.state;
    if (!estado) return false;
    const abre = lista[0] || (existe(normalizar(estado.autoComposerGenre)) ? normalizar(estado.autoComposerGenre) : 'funk');
    relevandoYo = true;
    try {
      if (normalizar(estado.autoComposerGenre) !== abre && typeof window.setAutoComposerGenre === 'function') {
        window.setAutoComposerGenre(abre, { mode: 'manual', apply: estado.playing === true ? 'smooth' : 'immediate' });
      }
    } finally { relevandoYo = false; }
    prepararArranque(abre, lista.slice(1));
    return true;
  }

  /**
   * «Jam session 🎷» en el selector (2026-11-19, el usuario: «¿por qué no me aparece para elegir?»). Como fusión, es
   * un género de tronco variable: el setter pregunta aquí y suena el músico que abre, sorteado entre las bandas de
   * ABREN_LA_JAM (los demás los trae la propia jam). Cualquier otra elección a mano que no sea su relevo la para.
   */
  function resolverGenero(genero, modo) {
    if (genero !== 'jam') {
      alElegirGenero(genero, modo);
      return genero;
    }
    const estado = window.state;
    const queSuena = normalizar(estado?.autoComposerGenre);
    // Ya dirigiendo (el ▶ o el móvil vuelven a mandar «jam»): sigue la que suena, sin sortear otra.
    if (dirige && existe(queSuena)) return queSuena;
    if (!estado || modo !== 'manual') return existe(queSuena) ? queSuena : 'funk';
    const musicos = ABREN_LA_JAM.filter(existe);
    const sal = window.Semillas && typeof window.Semillas.salDeLaSesion === 'function' ? window.Semillas.salDeLaSesion() : '';
    const azar = window.Semillas && typeof window.Semillas.azar === 'function'
      ? window.Semillas.azar('jam-session', 'abre', Number(estado.autoComposerSongCounter) || 0, vecesElegida, sal)
      : Math.random;
    vecesElegida += 1;   // elegirla dos veces en la misma sesión no repite al que abre
    const abre = musicos.length ? musicos[Math.min(musicos.length - 1, Math.floor(azar() * musicos.length))] : 'funk';
    prepararArranque(abre, []);
    return abre;
  }

  /** Lo que enseñan los selectores: «jam» mientras dirige (debajo suena el género del músico). */
  function aLaVista(genero) { return dirige ? 'jam' : genero; }

  function parar() {
    if (!dirige) return;
    dirige = false;
    turno = null;
    etapaVigente = null;
  }

  /** El setter de género pregunta aquí: una elección a mano que no es el relevo de la jam la para. */
  function alElegirGenero(genero, modo) {
    if (dirige && modo === 'manual' && !relevandoYo) parar();
  }

  function estado() {
    return {
      dirige, etapa: etapaVigente, turno: turno ? { ...turno } : null, compasesPorEtapa: compasesPorEtapa(),
      cadenaPendiente: cadenaPedida.slice(indiceDeCadena), recientes: recientes.slice(), diario: diario.slice(-64),
    };
  }

  window.JamSession = { empezar, parar, resolverGenero, aLaVista, alCompas, papeles, conPistaDelSolista, esLaPistaDelSolista, alElegirGenero, dirige: () => dirige, estado, VECINOS, ETAPAS };

  // ?jam=funk,reggae — para oírla sin consola. Espera a que SUENE: el ▶ de la portada elige estilo al arrancar, y esa
  // elección a mano pararía una jam lanzada antes del play. Se lanza una vez, a los dos segundos de sonar.
  try {
    const pedida = new URLSearchParams(location.search).get('jam');
    if (pedida) {
      // Dos segundos = ocho miradas seguidas sonando (sin reloj de pared: este archivo va en el perfil del motor).
      let miradasSonando = 0;
      const esperarAlPlay = setInterval(() => {
        if (!window.state || window.state.playing !== true || typeof window.setAutoComposerGenre !== 'function') { miradasSonando = 0; return; }
        miradasSonando += 1;
        if (miradasSonando < 8) return;
        clearInterval(esperarAlPlay);
        empezar(pedida);
      }, 250);
    }
  } catch (e) { window.RedDeFallos?.anotar(e, 'JamSession · ?jam= del enlace'); }
})();
