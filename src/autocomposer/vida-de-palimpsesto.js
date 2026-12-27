/**
 * LA VIDA DE PALIMPSESTO — cada reproducción es una vida, y el palimpsesto guarda su diario.
 * ============================================================================
 * (2026-09-17, el usuario: "no es el diario del motor: cada reproducción es como una vida aleatoria,
 * y en el palimpsesto queda registrado el diario de esta vida" — donde quedan "emociones, cosas que han
 * pasado, cosas que quiere decir y no dice: lo que se guardaría en un diario".)
 *
 * PASO 1: QUIÉN ES Y QUÉ LE PASA. PASO 2: LOS SECRETOS — lo que quiere decir y calla (abajo, SECRETOS).
 * PASO 3: EL PALIMPSESTO DE VIDAS — cada vida nace sobre las anteriores: puede heredar, sin saberlo, algo que
 * otra vida nunca llegó a decir (HERENCIA), y deja su DIARIO escrito en frases (diario()). Las frases musicales
 * ya se heredaban por el corpus; lo nuevo es heredar lo callado.
 *
 * Al empezar una reproducción nace alguien con un TEMPERAMENTO. Cada canción es un DÍA de su vida, con un
 * SUCESO (un encuentro, una pérdida, un día en que no pasa nada…). Los sucesos se encadenan con lógica
 * —tras una pérdida es más probable un recuerdo o la soledad— y nunca se repite el mismo dos días seguidos.
 * El suceso empuja su ESTADO (ánimo y agitación), que vuelve poco a poco hacia su temperamento: la inercia
 * de una persona, no un dado por canción.
 *
 * Del estado sale lo que la canción SIENTE, escrito en la copia de la receta de ese día — campos que ya
 * tienen lector, así que la vida se oye:
 *   emocion   → EmotionDirector (tensión, densidad, memoria)
 *   intencion → director artístico (rubato, densidad, aspereza)
 *   energy / intensity → la docena de lectores de energía de la receta
 *   bpm       → el tempo del día (aplicarTempoDeLaReceta, justo después)
 * La CARA (el timbre) la sigue eligiendo la bolsa sin repetición: la vida decide cómo se siente el día, no
 * con qué instrumento se cuenta.
 *
 * Una vida muere al cerrar la página o tras 20 minutos sin canciones (SILENCIO_QUE_TERMINA_UNA_VIDA_MS);
 * la siguiente reproducción es otra persona. Sus días se guardan (localStorage, `palimpsestoVidasV1`) para los
 * pasos 2 y 3. El modo duro (palimpsesto-hard) conserva sus recetas viscerales: la vida solo lo apunta.
 *
 * Knobs: window.VIDA_DE_PALIMPSESTO = false · window.VIDA_TEMPERAMENTO = 'melancolico'|… (para oír uno)
 * Diagnóstico: window.VidaDePalimpsesto.vidaActual() · .vidasGuardadas()
 */
(function () {
  'use strict';

  // AZAR SEMBRADO (2026-10-19, PLAN-DIEZ F5.2): las 9 tiradas de este archivo salen del dado del compás de la
  // canción (con la sal de la sesión): el enlace reproduce lo mismo. Knob: AZAR_SEMBRADO = false → Math.random.
  const tiradaDelCompas = () => (window.Semillas ? window.Semillas.tiradaEnVivo('vida-de-palimpsesto') : Math.random());

  const CLAVE_ALMACEN = 'palimpsestoVidasV1';
  const VIDAS_GUARDADAS_MAX = 30;
  const DIAS_GUARDADOS_MAX = 200;
  const SILENCIO_QUE_TERMINA_UNA_VIDA_MS = 20 * 60 * 1000;
  const INERCIA_HACIA_EL_TEMPERAMENTO = 0.35;   // cuánto vuelve cada día a su manera de ser

  // Ánimo (valencia) y agitación (activación), de -1 a 1: dónde descansa cada manera de ser.
  const TEMPERAMENTOS = {
    melancolico: { animo: -0.35, agitacion: -0.3 },
    inquieto: { animo: 0, agitacion: 0.45 },
    sereno: { animo: 0.25, agitacion: -0.45 },
    ardiente: { animo: -0.1, agitacion: 0.6 },
    luminoso: { animo: 0.5, agitacion: 0.1 },
  };

  // Qué le hace cada suceso al estado, y qué suele venir después (más peso = más probable al día siguiente).
  const SUCESOS = {
    encuentro: { animo: 0.5, agitacion: 0.2, despues: { descubrimiento: 2, celebracion: 2, rutina: 1 } },
    perdida: { animo: -0.65, agitacion: -0.15, despues: { recuerdo: 3, soledad: 3, ruptura: 1 } },
    ruptura: { animo: -0.4, agitacion: 0.55, despues: { soledad: 2, perdida: 1, descubrimiento: 1 } },
    descubrimiento: { animo: 0.3, agitacion: 0.45, despues: { encuentro: 2, celebracion: 1 } },
    rutina: { animo: 0, agitacion: -0.25, despues: { nada: 2, recuerdo: 1, encuentro: 1 } },
    recuerdo: { animo: -0.15, agitacion: -0.1, despues: { soledad: 1, encuentro: 1, nada: 1 } },
    celebracion: { animo: 0.55, agitacion: 0.55, despues: { rutina: 2, nada: 1 } },
    soledad: { animo: -0.35, agitacion: -0.4, despues: { recuerdo: 2, encuentro: 1, descubrimiento: 1 } },
    nada: { animo: 0, agitacion: 0, despues: { rutina: 1, encuentro: 1, recuerdo: 1 } },
  };
  const PESO_BASE_DE_CADA_SUCESO = 1;

  // ── LOS SECRETOS (paso 2) ────────────────────────────────────────────────────
  // Lo que quiere decir y no dice. Un día intenso puede dejarle un secreto: un motivo que la vida GUARDA sin
  // tocar (lo da el corpus, pero no se archiva en la biblioteca: es de esta vida). Cada día callado sube su
  // presión, más cuanto más cargado va el día. Con presión media ASOMA — al cerrar el groove suenan sus dos
  // primeras notas, bajito, y se corta —; al tope, o en un día que empuja a decirlo, se CONFIESA: suena entero
  // al abrir el final y se libera. Si pasan demasiados días sin decirlo, se lo GUARDA: deja de asomar y el
  // diario apunta que murió callado. Un solo secreto actúa por día; nunca más de dos vivos a la vez.
  const SUCESOS_QUE_DEJAN_SECRETO = { perdida: 0.5, ruptura: 0.5, encuentro: 0.35, recuerdo: 0.3 };
  const SUCESOS_QUE_EMPUJAN_A_DECIRLO = new Set(['encuentro', 'celebracion', 'perdida']);
  const SECRETOS_VIVOS_MAX = 2;
  const PRESION_PARA_ASOMAR = 0.4;
  const PRESION_QUE_EMPUJA = 0.9;
  const PRESION_QUE_DESBORDA = 1.5;
  const PROBABILIDAD_DE_QUE_EL_DIA_LO_EMPUJE = 0.35;   // un buen día no siempre basta para decirlo
  const DIAS_HASTA_GUARDARLO_PARA_SIEMPRE = 12;
  // No todos los días y nunca dos seguidos (medido: sin esa regla una vida asomó diez días seguidos — un tic,
  // no una duda). Asomar tiene que ser raro para que se note.
  const PROBABILIDAD_DE_ASOMAR = 0.4;

  // Intención del día según lo que siente (vocabulario de INTENCION_A_PERFIL del director emocional).
  const INTENCION_DE_LA_EMOCION = {
    tristeza: 'intima', nostalgia: 'intima', serenidad: 'intima', amor: 'intima',
    furia: 'visceral', agresividad: 'visceral', alegria: 'festiva', esperanza: 'epica', asombro: 'epica',
    ansiedad: 'visceral', epica: 'epica', osadia: 'festiva', misterio: 'hipnotica', deseo: 'intima', euforia: 'festiva',
  };

  function limitar(valor) { return Math.max(-1, Math.min(1, valor)); }

  // SATURACIÓN SUAVE (medido en la primera vida ardiente: la agitación clavada en 1,0 cinco días de doce — una
  // vida pegada al tope es justo lo monótono y pesado). Cuanto más cerca del extremo hacia el que empuja el
  // suceso, menos empuja; hacia el otro lado empuja entero. Quien ya está al límite no se agita más: solo baja.
  function empujar(actual, impulso) {
    const yaEnEsaDireccion = Math.max(0, Math.sign(impulso) * actual);
    return limitar(actual + impulso * (1 - 0.8 * yaEnEsaDireccion));
  }

  function elegirPonderado(pesos) {
    const entradas = Object.entries(pesos).filter(([, peso]) => peso > 0);
    let tirada = tiradaDelCompas() * entradas.reduce((suma, [, peso]) => suma + peso, 0);
    for (const [nombre, peso] of entradas) {
      tirada -= peso;
      if (tirada < 0) return nombre;
    }
    return entradas[entradas.length - 1][0];
  }

  // De ánimo y agitación a una de las nueve emociones del motor.
  function emocionDelEstado(animo, agitacion, suceso) {
    if (animo <= -0.25) {
      if (agitacion >= 0.6) return 'agresividad';
      if (agitacion >= 0.25) return 'furia';
      return suceso === 'recuerdo' ? 'nostalgia' : 'tristeza';
    }
    if (animo >= 0.25) {
      if (agitacion >= 0.25) return suceso === 'descubrimiento' ? 'esperanza' : 'alegria';
      return suceso === 'encuentro' ? 'amor' : 'serenidad';
    }
    if (agitacion >= 0.3) return 'asombro';
    return 'nostalgia';
  }

  function leerVidasGuardadas() {
    try { return JSON.parse(window.localStorage.getItem(CLAVE_ALMACEN) || '[]') || []; } catch (e) { return []; }
  }
  function guardarVida(vida) {
    try {
      const vidas = leerVidasGuardadas().filter((otra) => otra.id !== vida.id);
      vidas.push({ ...vida, dias: vida.dias.slice(-DIAS_GUARDADOS_MAX) });
      window.localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(vidas.slice(-VIDAS_GUARDADAS_MAX)));
    } catch (e) { window.RedDeFallos?.avisar(e, 'guardar la vida del palimpsesto (sin almacén: privado o headless; la vida sigue viviendo, solo no queda escrita)'); }
  }

  let vida = null;

  function nacer() {
    const forzado = String(window.VIDA_TEMPERAMENTO || '').toLowerCase();
    const temperamento = TEMPERAMENTOS[forzado] ? forzado : Object.keys(TEMPERAMENTOS)[Math.floor(tiradaDelCompas() * Object.keys(TEMPERAMENTOS).length)];
    const base = TEMPERAMENTOS[temperamento];
    vida = {
      id: Date.now().toString(36) + Math.floor(tiradaDelCompas() * 1e6).toString(36),
      nacio: new Date().toISOString(),
      temperamento,
      animo: base.animo,
      agitacion: base.agitacion,
      dias: [],
      secretos: [],
      callados: [],
      herencia: null,
      secretosNacidos: 0,
      ultimaCancionMs: Date.now(),
    };
    heredarUnSilencio(vida);
    if (window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.recordLayerEvents === 'function') {
      window.AutoDJCompositionTrace.recordLayerEvents('VidaDePalimpsesto', 1, { section: 'nace:' + temperamento });
    }
    return vida;
  }

  // El día de la canción `contador`. Idempotente: el reroll puede llamarse varias veces por la misma canción.
  function vivirElDia(contador, cara) {
    if (!vida || Date.now() - vida.ultimaCancionMs > SILENCIO_QUE_TERMINA_UNA_VIDA_MS) nacer();
    vida.ultimaCancionMs = Date.now();
    const yaVivido = vida.dias.find((dia) => dia.cancion === contador);
    if (yaVivido) return yaVivido;

    const anterior = vida.dias[vida.dias.length - 1] || null;
    const pesos = {};
    for (const nombre of Object.keys(SUCESOS)) pesos[nombre] = PESO_BASE_DE_CADA_SUCESO;
    if (anterior) {
      for (const [nombre, peso] of Object.entries(SUCESOS[anterior.suceso].despues)) pesos[nombre] += peso;
      pesos[anterior.suceso] = 0;   // nunca el mismo suceso dos días seguidos
    }
    const suceso = elegirPonderado(pesos);
    const base = TEMPERAMENTOS[vida.temperamento];
    const animoConInercia = vida.animo + (base.animo - vida.animo) * INERCIA_HACIA_EL_TEMPERAMENTO;
    const agitacionConInercia = vida.agitacion + (base.agitacion - vida.agitacion) * INERCIA_HACIA_EL_TEMPERAMENTO;
    vida.animo = empujar(animoConInercia, SUCESOS[suceso].animo);
    vida.agitacion = empujar(agitacionConInercia, SUCESOS[suceso].agitacion);
    const emocion = emocionDelEstado(vida.animo, vida.agitacion, suceso);
    const secretoDelDia = vivirLosSecretos(suceso, contador);
    const dia = {
      cancion: contador,
      numero: vida.dias.length + 1,
      cuando: new Date().toISOString(),
      cara: cara || null,
      suceso,
      emocion,
      animo: Math.round(vida.animo * 100) / 100,
      agitacion: Math.round(vida.agitacion * 100) / 100,
      secreto: secretoDelDia,   // { accion: 'nace'|'asoma'|'confiesa'|'guarda', numero, presion } o null
    };
    vida.dias.push(dia);
    guardarVida(vida);
    if (window.AutoDJCompositionTrace && typeof window.AutoDJCompositionTrace.recordLayerEvents === 'function') {
      window.AutoDJCompositionTrace.recordLayerEvents('VidaDePalimpsesto', 1, { section: suceso + ':' + emocion });
    }
    return dia;
  }

  // ── HERENCIA: lo que otra vida calló ─────────────────────────────────────────
  // Al nacer, se miran las últimas vidas: lo que se llevaron sin decir (secretos vivos al morir) y lo que se
  // guardaron para siempre. Con PROBABILIDAD_DE_HEREDAR, uno de esos silencios entra en esta vida como secreto
  // propio, con algo de presión ya puesta — no sabe de dónde le viene. Cada silencio se hereda UNA sola vez: si
  // una vida ya lo recibió, no pasa a otra (un fantasma que rondara todas las vidas sería otra forma de tic).
  const VIDAS_QUE_SE_MIRAN_AL_NACER = 6;
  const PROBABILIDAD_DE_HEREDAR = 0.6;
  const PRESION_DE_LO_HEREDADO = 0.3;
  function heredarUnSilencio(vidaQueNace) {
    if (!window.PalimpsestoCorpus) return;
    const anteriores = leerVidasGuardadas().filter((otra) => otra.id !== vidaQueNace.id).slice(-VIDAS_QUE_SE_MIRAN_AL_NACER);
    const yaHeredados = new Set(leerVidasGuardadas().map((otra) => otra.herencia && otra.herencia.clave).filter(Boolean));
    const silencios = [];
    for (const anterior of anteriores) {
      for (const secreto of [...(anterior.secretos || []), ...(anterior.callados || [])]) {
        const clave = anterior.id + '#' + secreto.numero;
        if (secreto.motivo && !yaHeredados.has(clave)) silencios.push({ clave, anterior, secreto });
      }
    }
    if (!silencios.length || tiradaDelCompas() >= PROBABILIDAD_DE_HEREDAR) return;
    const elegido = silencios[Math.floor(tiradaDelCompas() * silencios.length)];
    vidaQueNace.secretosNacidos += 1;
    const origen = { clave: elegido.clave, vida: elegido.anterior.id, nacio: elegido.anterior.nacio, temperamento: elegido.anterior.temperamento, suceso: elegido.secreto.suceso };
    vidaQueNace.herencia = origen;
    vidaQueNace.secretos.push({
      numero: vidaQueNace.secretosNacidos, nacioEnDia: 0, suceso: elegido.secreto.suceso, dias: 0,
      presion: PRESION_DE_LO_HEREDADO, motivo: elegido.secreto.motivo, heredadoDe: origen,
    });
  }

  // ── EL DIARIO LEGIBLE ────────────────────────────────────────────────────────
  const TEXTO_DEL_TEMPERAMENTO = { melancolico: 'melancólico', inquieto: 'inquieto', sereno: 'sereno', ardiente: 'ardiente', luminoso: 'luminoso' };
  const TEXTO_DEL_SUCESO = {
    encuentro: 'Conoció a alguien', perdida: 'Perdió algo', ruptura: 'Algo se rompió', descubrimiento: 'Descubrió algo',
    rutina: 'Un día como otro', recuerdo: 'Le volvió un recuerdo', celebracion: 'Hubo algo que celebrar',
    soledad: 'Pasó el día a solas', nada: 'No pasó nada',
  };
  const TEXTO_DE_LA_EMOCION = {
    tristeza: 'tristeza', nostalgia: 'nostalgia', serenidad: 'calma', amor: 'ternura', furia: 'rabia',
    agresividad: 'furia', alegria: 'alegría', esperanza: 'esperanza', asombro: 'asombro',
    ansiedad: 'ansiedad', epica: 'grandeza', osadia: 'osadía', misterio: 'inquietud', deseo: 'deseo', euforia: 'euforia',
  };
  function textoDelSecreto(secreto) {
    if (!secreto) return '';
    if (secreto.accion === 'nace') return ' Se guardó algo que no dijo.';
    if (secreto.accion === 'asoma') return secreto.heredado ? ' Estuvo a punto de decir algo que no sabía de dónde le venía.' : ' Estuvo a punto de decirlo.';
    if (secreto.accion === 'confiesa') return secreto.heredado ? ' Dijo por fin lo que otra vida había callado.' : ' Por fin lo dijo.';
    if (secreto.accion === 'guarda') return ' Decidió no decirlo nunca.';
    return '';
  }
  function horaLegible(iso) {
    try { return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }
  // Cuando lo que pasó y lo que sintió van en direcciones opuestas, el diario lo dice: "algo se rompió; aun así,
  // sintió alegría" es una persona luminosa, no un fallo (sin el "aun así" se leía como un error).
  const SUCESOS_QUE_DUELEN = new Set(['perdida', 'ruptura', 'soledad']);
  const SUCESOS_QUE_ALEGRAN = new Set(['encuentro', 'celebracion', 'descubrimiento']);
  const EMOCIONES_LUMINOSAS = new Set(['alegria', 'esperanza', 'serenidad', 'amor', 'asombro', 'epica', 'osadia', 'euforia']);   // = EMOCIONES_CLARAS del timón (check:listasgemelas)
  const EMOCIONES_OSCURAS = new Set(['tristeza', 'furia', 'agresividad', 'ansiedad', 'misterio']);
  function aunAsi(suceso, emocion) {
    return (SUCESOS_QUE_DUELEN.has(suceso) && EMOCIONES_LUMINOSAS.has(emocion))
      || (SUCESOS_QUE_ALEGRAN.has(suceso) && EMOCIONES_OSCURAS.has(emocion)) ? 'aun así, ' : '';
  }
  function fechaLegible(iso) {
    try { return new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(iso || ''); }
  }
  // El diario de una vida en frases. Sin argumento, la vida actual (o la última guardada).
  function diario(idDeVida) {
    const guardadas = leerVidasGuardadas();
    const laVida = idDeVida ? guardadas.find((otra) => otra.id === idDeVida) : (vida || guardadas[guardadas.length - 1]);
    if (!laVida) return 'Todavía no ha vivido nadie.';
    const lineas = [`Nació el ${fechaLegible(laVida.nacio)}, de temperamento ${TEXTO_DEL_TEMPERAMENTO[laVida.temperamento] || laVida.temperamento}.`];
    if (laVida.herencia) {
      lineas.push(`Traía, sin saberlo, algo que otra vida, de temperamento ${TEXTO_DEL_TEMPERAMENTO[laVida.herencia.temperamento] || laVida.herencia.temperamento} y nacida el ${fechaLegible(laVida.herencia.nacio)}, nunca llegó a decir.`);
    }
    for (const dia of laVida.dias || []) {
      lineas.push(`Día ${dia.numero} (${horaLegible(dia.cuando)}). ${TEXTO_DEL_SUCESO[dia.suceso] || dia.suceso}; ${aunAsi(dia.suceso, dia.emocion)}sintió ${TEXTO_DE_LA_EMOCION[dia.emocion] || dia.emocion}.${textoDelSecreto(dia.secreto)}`);
    }
    const sinDecir = (laVida.secretos || []).length;
    const callados = (laVida.callados || []).length;
    lineas.push(`Lleva ${laVida.dias.length} ${laVida.dias.length === 1 ? 'día' : 'días'} vividos.`
      + (sinDecir ? ` Guarda ${sinDecir === 1 ? 'una cosa' : sinDecir + ' cosas'} sin decir.` : '')
      + (callados ? ` Calló para siempre ${callados === 1 ? 'una' : callados}.` : ''));
    return lineas.join('\n');
  }

  // Nacen, pesan y actúan los secretos de un día. Devuelve lo que hizo el secreto que actuó hoy (o null).
  function vivirLosSecretos(suceso, contador) {
    // Calibrado midiendo 200 vidas de 30 días: con 0,18 + 0,25 × carga los secretos se decían en 3 días de mediana
    // (3,6 confesiones por vida, ninguno callado para siempre) — alguien que lo suelta todo, no alguien que guarda algo.
    const cargaDelDia = 0.07 + 0.13 * Math.max(Math.abs(vida.animo), Math.abs(vida.agitacion));
    for (const secreto of vida.secretos) {
      secreto.dias += 1;
      secreto.presion = Math.round((secreto.presion + cargaDelDia) * 100) / 100;
    }
    let accionDeHoy = null;
    // El que más pesa es el que actúa.
    const masPesado = vida.secretos.slice().sort((a, b) => b.presion - a.presion)[0] || null;
    if (masPesado) {
      const loEmpujan = masPesado.presion >= PRESION_QUE_EMPUJA && SUCESOS_QUE_EMPUJAN_A_DECIRLO.has(suceso)
        && tiradaDelCompas() < PROBABILIDAD_DE_QUE_EL_DIA_LO_EMPUJE;
      if (masPesado.presion >= PRESION_QUE_DESBORDA || loEmpujan) {
        accionDeHoy = { accion: 'confiesa', numero: masPesado.numero, presion: masPesado.presion, motivo: masPesado.motivo, heredado: Boolean(masPesado.heredadoDe) };
        vida.secretos = vida.secretos.filter((secreto) => secreto !== masPesado);
      } else if (masPesado.dias >= DIAS_HASTA_GUARDARLO_PARA_SIEMPRE) {
        accionDeHoy = { accion: 'guarda', numero: masPesado.numero, presion: masPesado.presion, heredado: Boolean(masPesado.heredadoDe) };
        vida.secretos = vida.secretos.filter((secreto) => secreto !== masPesado);
        // Lo callado para siempre se conserva CON su motivo: otra vida podrá heredarlo.
        vida.callados.push({ numero: masPesado.numero, suceso: masPesado.suceso, motivo: masPesado.motivo, heredadoDe: masPesado.heredadoDe || null });
      } else if (masPesado.presion >= PRESION_PARA_ASOMAR && masPesado.ultimoDiaQueAsomo !== vida.dias.length
          && tiradaDelCompas() < PROBABILIDAD_DE_ASOMAR) {
        masPesado.ultimoDiaQueAsomo = vida.dias.length + 1;
        accionDeHoy = { accion: 'asoma', numero: masPesado.numero, presion: masPesado.presion, motivo: masPesado.motivo, heredado: Boolean(masPesado.heredadoDe) };
      }
    }
    // Un día intenso puede dejar uno nuevo (si hoy no ha hablado otro: el día de una confesión no se carga otro).
    const probabilidadDeSecreto = SUCESOS_QUE_DEJAN_SECRETO[suceso] || 0;
    const corpus = window.PalimpsestoCorpus;
    if (!accionDeHoy && vida.secretos.length < SECRETOS_VIVOS_MAX && tiradaDelCompas() < probabilidadDeSecreto
        && corpus && typeof corpus.motivoParaUnSecreto === 'function') {
      vida.secretosNacidos += 1;
      const motivo = corpus.motivoParaUnSecreto(contador * 131 + vida.secretosNacidos * 17 + Math.floor(tiradaDelCompas() * 1000));
      if (motivo) {
        vida.secretos.push({ numero: vida.secretosNacidos, nacioEnDia: vida.dias.length + 1, suceso, dias: 0, presion: 0, motivo });
        accionDeHoy = { accion: 'nace', numero: vida.secretosNacidos, presion: 0 };
      }
    }
    return accionDeHoy;
  }

  // Lo que el secreto de HOY pide al compositor: { accion: 'asoma'|'confiesa', numero, motivo } o null.
  function secretoDeHoy() {
    const dia = (window.state || {}).__diaDeLaVida;
    const secreto = dia && dia.secreto;
    return secreto && (secreto.accion === 'asoma' || secreto.accion === 'confiesa') && secreto.motivo ? secreto : null;
  }

  /**
   * Escribe el día en la COPIA de receta de la canción (state.autoComposerSongRecipe). Lo llama el reroll
   * justo después de elegir cara y antes de aplicar su tempo. Devuelve el día, o null si no aplica.
   */
  function aplicar(recetaDeCancion, estado) {
    if (window.VIDA_DE_PALIMPSESTO === false || !recetaDeCancion || !estado) return null;
    if (String(estado.autoComposerGenre || recetaDeCancion.genre || '').toLowerCase() !== 'palimpsesto') return null;
    const dia = vivirElDia(Math.round(Number(estado.autoComposerSongCounter) || 0), recetaDeCancion.name);
    estado.__diaDeLaVida = dia;
    if (estado.autoComposerPalimpsestoDuro === true) return dia;   // la cuchilla tiene su propia emoción

    recetaDeCancion.emocion = dia.emocion;
    recetaDeCancion.intencion = INTENCION_DE_LA_EMOCION[dia.emocion] || recetaDeCancion.intencion;
    // La agitación del día mueve la energía de la cara hasta un ±18 % y el tempo dentro de su franja.
    const escalaDeEnergia = 1 + 0.18 * dia.agitacion;
    if (Number.isFinite(Number(recetaDeCancion.energy))) recetaDeCancion.energy = Math.round(Number(recetaDeCancion.energy) * escalaDeEnergia * 100) / 100;
    if (Number.isFinite(Number(recetaDeCancion.intensity))) recetaDeCancion.intensity = Math.round(Number(recetaDeCancion.intensity) * escalaDeEnergia * 100) / 100;
    if (Array.isArray(recetaDeCancion.bpm) && recetaDeCancion.bpm.length === 2) {
      const desplazamiento = 0.22 * dia.agitacion;
      recetaDeCancion.bpm = recetaDeCancion.bpm.map((extremo) => Math.max(0, Math.min(1, Number(extremo) + desplazamiento)));
    }
    return dia;
  }

  window.VidaDePalimpsesto = {
    aplicar,
    vidaActual: () => vida,
    secretoDeHoy,
    diario,
    vidasGuardadas: leerVidasGuardadas,
    TEMPERAMENTOS,
    SUCESOS,
  };
})();
