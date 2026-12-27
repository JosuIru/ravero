/**
 * RAVERO EN CONJUNTO — el COMPAÑERO (2026-10-05)
 * ==============================================
 * Este Ravero compone y toca SU música (su estilo, sus instrumentos) a la vez que un Ravero máster en
 * la misma sala, y encaja con él. Se abre con `?seguir=<sala>#t=<llave>&m=compone` (el enlace
 * «🎼 Otro Ravero compone a la vez» del panel del mando del máster); la conexión y el reloj común
 * los pone mando-seguidor.js (window.RaveroConjunto). Con cada compás el máster cuenta
 * (mando-conjunto.js): cuándo empieza a sonar, su tempo, tónica y escala, y el acorde y la sección
 * de los 8 compases siguientes. Aquí:
 *
 *   · TEMPO: prestado por TempoPrestado (src/core/tempo-prestado.js, el dueño del bloqueo de tempo), quieto
 *     (sin el tempo que respira ni el ritardando final: cambiarían el tempo sin mirar el bloqueo). Al irse se
 *     suelta y TempoPrestado devuelve lo de antes. Hasta el 10-09 lo hacía aquí a mano y se pisaba con tocar
 *     encima, y apagaba el rubato sin restaurarlo (el tempo volvía a su base en el compás siguiente).
 *   · COMPÁS ALINEADO: el planificador se adelanta o se espera unos ms (state.nextNoteTime, como ya
 *     hace él mismo al reanudar) hasta que el 1 de aquí cae en el 1 del máster. La primera vez puede
 *     esperar casi un compás; luego, como mucho 12 ms por compás (más de 120 ms de desvío: otra espera).
 *   · TONALIDAD: la escala por su setter (setAutoComposerScale) y la tónica por el plan tonal
 *     (casaTonalActual consulta casaTonal()).
 *   · ACORDES Y SECCIONES: los ganchos de una línea en los dueños de esas decisiones consultan
 *     window.AlineacionExterna: la raíz de los clips (refresh-managed-clip-midi: chordRootForClip →
 *     raizEn, la raíz por compás → ajustarRaices; medido: sin esto los acordes del compañero solo
 *     seguían al máster la mitad de las veces), getArrangementDiatonicChord → acordeEn(compás),
 *     BandComposer.getBandChordOffsetForBar → offsetEn(compás), la fase macro viva y futura →
 *     faseEn(compás). Sin dato para ese compás, devuelven undefined y decide el compositor de aquí.
 *
 * Cada compás de aquí corresponde a uno del máster con un desplazamiento fijo (`desplazamiento`): los
 * dos cuentan desde que empezaron, no desde el mismo sitio.
 *
 * Sin `&m=compone` este archivo no hace NADA. Con él, se registra como fuente 'conjunto' de window.AlineacionExterna
 * (src/core/alineacion-externa.js, el dueño del global).
 */
(function () {
  'use strict';

  const conjunto = window.RaveroConjunto;
  if (!conjunto || (conjunto.modo !== 'compone' && conjunto.modo !== 'reserva')) return; // la reserva (06-10) también se alinea

  const PASOS = () => Number(window.STEPS) || 16;
  const CORRECCION_MAXIMA_MS = 12; // por compás, una vez alineado (con 5, un cambio de tempo del máster tardaba compases en absorberse)
  const ERROR_PARA_SALTAR_MS = 120; // por encima, se alinea de golpe (esperando: se oye un hueco)
  const TOLERANCIA_MS = 1.5;
  const SIN_NOTICIAS_MS = 8000;

  /** compás del máster → { raiz, calidad, fase } */
  const partitura = new Map();
  let desplazamiento = null; // compás del máster − compás de aquí
  let ultimo = null; // el último mensaje del máster
  let ultimoMs = 0;
  let prestado = false; // si hay préstamo de tempo de TempoPrestado que soltar al irse
  const cuentas = { mensajes: 0, ajustes: 0, saltos: 0, ultimoErrorMs: null, acordesServidos: 0, clipsDesalineados: 0, preguntas: 0 };

  function pc(nota) {
    return ((Math.round(Number(nota)) % 12) + 12) % 12;
  }

  function vigente() {
    return !!ultimo && performance.now() - ultimoMs < SIN_NOTICIAS_MS && desplazamiento !== null;
  }

  /**
   * EN GRADOS, NO EN NOTAS (medido el 05-10). Se copia «el máster está en el IV de su tónica» como «el
   * IV de mi tónica actual». Con notas absolutas, un clip escrito mientras la tónica de aquí aún no era
   * la del máster quedaba bien… hasta que la tónica cambiaba y el reconciliador de tónica (que transpone
   * los clips escritos con la vieja) lo movía: 0 de 4 compases con la raíz del máster, todas a −3. En
   * grados, esa transposición es justo la que lo deja en la nota del máster.
   */
  function claseEnLaTonicaDeAqui(dato, tonicaAqui) {
    if (!dato || dato.raiz === null || ultimo.tonica === null || !Number.isFinite(tonicaAqui)) return null;
    return pc(tonicaAqui + (dato.raiz - ultimo.tonica));
  }

  function tonicaDeAqui() {
    const st = window.state || {};
    const raiz = Number(st.autoComposerPhraseRoot);
    return Number.isFinite(raiz) ? raiz + (Number(st.autoComposerKeyShift) || 0) : null;
  }

  function delMaster(compasAqui) {
    if (!vigente()) return null;
    return partitura.get(Math.round(Number(compasAqui)) + desplazamiento) || null;
  }

  // --- Lo que consultan los ganchos del compositor -------------------------------------------
  /** Tríada en notas MIDI (alrededor del Do central, como getArrangementDiatonicChord). */
  function acordeEn(compasAqui) {
    const dato = delMaster(compasAqui);
    const clase = claseEnLaTonicaDeAqui(dato, tonicaDeAqui());
    if (clase === null) return undefined;
    const raiz = 60 + (clase > 6 ? clase - 12 : clase);
    const tercera = dato.calidad === 'm' || dato.calidad === 'dim' ? 3 : 4;
    const quinta = dato.calidad === 'dim' ? 6 : dato.calidad === 'aum' ? 8 : 7;
    cuentas.acordesServidos += 1;
    return [raiz, raiz + tercera, raiz + quinta];
  }

  /** La raíz del máster en un compás, en la octava más cercana a `cerca` (la raíz que habría aquí). */
  function raizEn(compasAqui, cerca, tonica) {
    const clase = claseEnLaTonicaDeAqui(delMaster(compasAqui), Number.isFinite(tonica) ? tonica : tonicaDeAqui());
    if (clase === null || !Number.isFinite(cerca)) return undefined;
    cuentas.acordesServidos += 1;
    return cerca + pc(clase - pc(cerca) + 6) - 6;
  }

  /** Las raíces por compás de un clip (refresh-managed-clip-midi), cambiadas en su sitio por las del máster. */
  function ajustarRaices(compasDeInicio, raices, tonica) {
    if (!Array.isArray(raices)) return;
    for (let i = 0; i < raices.length; i += 1) {
      const raiz = raizEn(compasDeInicio + i, Number.isFinite(raices[i]) ? raices[i] : tonica, tonica);
      if (Number.isFinite(raiz)) raices[i] = raiz;
    }
  }

  /**
   * ¿Este clip se escribió con otras raíces que las del máster? (el reconciliador de run-bar-maintenance
   * lo reescribe). Medido el 05-10: la siembra escribe los clips antes de que lleguen los acordes del
   * máster y nadie los volvía a escribir: 0 de 4 compases con su raíz.
   */
  function clipDesalineado(clip) {
    cuentas.preguntas += 1;
    if (!vigente() || !clip || !clip.midiClipId) return false;
    const midiClip = window.midiClips ? window.midiClips[clip.midiClipId] : null;
    const raices = midiClip && Array.isArray(midiClip.__chordRootPerBar) ? midiClip.__chordRootPerBar : null;
    if (!raices) return false;
    const inicio = Number(clip.startBar) || 0;
    for (let i = 0; i < raices.length; i += 1) {
      // El clip guarda notas con la tónica con la que se escribió (__genRoot); se compara en esa.
      const clase = claseEnLaTonicaDeAqui(delMaster(inicio + i), Number.isFinite(Number(clip.__genRoot)) ? Number(clip.__genRoot) : tonicaDeAqui());
      if (clase !== null && Number.isFinite(Number(raices[i])) && pc(raices[i]) !== clase) {
        cuentas.clipsDesalineados += 1;
        return true;
      }
    }
    return false;
  }

  /** Semitonos sobre la tónica de aquí (lo que suma la banda), entre −5 y +6. */
  function offsetEn(compasAqui) {
    const dato = delMaster(compasAqui);
    if (!dato || dato.raiz === null || ultimo.tonica === null) return undefined;
    const salto = pc(dato.raiz - ultimo.tonica); // el grado del máster: la banda lo suma a su tónica
    cuentas.acordesServidos += 1;
    return salto > 6 ? salto - 12 : salto;
  }

  function faseEn(compasAqui) {
    const dato = delMaster(compasAqui);
    return dato && dato.fase ? dato.fase : undefined;
  }

  /** La tónica del máster, en la octava más cercana a la de aquí (la usa el plan tonal). */
  function casaTonal() {
    const st = window.state;
    if (!vigente() || !st || ultimo.tonica === null) return undefined;
    const actual = Number(st.autoComposerPhraseRoot);
    if (!Number.isFinite(actual)) return undefined;
    const objetivo = pc(ultimo.tonica - (Number(st.autoComposerKeyShift) || 0));
    const salto = pc(objetivo - pc(actual));
    return actual + (salto > 6 ? salto - 12 : salto);
  }

  // --- Tempo y tonalidad -----------------------------------------------------------------------
  function imponerTempoYTonalidad(mensaje) {
    const st = window.state;
    if (!st) return;
    // El tempo EXACTO del compás del máster (de lo que dura, no del bpm redondeado), y sin rampa: el del
    // máster respira por secciones (medido en vivo el 05-10: 134 → 136 → 134 → 138 en medio minuto) y
    // persiguiéndolo con rampas de un compás nunca llegaba, y el compás no se alineaba (saltos de 736 ms).
    const bpm = mensaje.msPorCompas > 0 ? (PASOS() * 15000) / mensaje.msPorCompas : Number(mensaje.bpm) || null; // semicorchea = 15000/bpm ms
    // Forzado: abrir el enlace del conjunto es un gesto del usuario. applyBpm (dentro de TempoPrestado) pone también el
    // campo de tempo del estudio (10-06, «revisa que se sincronice el tempo en la interfaz»).
    if (bpm && window.TempoPrestado) prestado = window.TempoPrestado.pedir('conjunto', bpm, { forzar: true, quieto: true }) || prestado;
    if (typeof mensaje.escala === 'string' && st.autoComposerScale !== mensaje.escala && typeof window.setAutoComposerScale === 'function') {
      window.setAutoComposerScale(mensaje.escala);
      st.autoComposerSongScale = st.autoComposerScale; // la de la canción: el compositor vuelve a ella en cada compás
    }
    // La tónica la aplica el plan tonal (casaTonal, arriba) en el compás siguiente. Si algo la movió
    // por su cuenta (el cambio de canción), la «casa aplicada» ya no sirve: se olvida para que vuelva.
    const casa = casaTonal();
    if (Number.isFinite(casa) && pc(casa) !== pc(st.autoComposerPhraseRoot)) st.autoComposerCasaTonalAplicada = null;
  }

  function devolverElTempo() {
    if (!prestado) return;
    window.TempoPrestado?.soltar?.('conjunto');
    prestado = false;
  }

  // --- El compás alineado ----------------------------------------------------------------------
  function alinear(mensaje) {
    const st = window.state;
    const ctx = window.audioCtx;
    // POR QUÉ NO SE ALINEA, DICHO (10-06, «a veces parece que una máquina deja de sonar»): sin
    // desplazamiento no salen notas ni se tocan las de la otra casa, y las salidas de aquí eran mudas.
    if (!st || st.playing !== true) { cuentas.motivoNoAlineado = 'aquí no suena (play)'; return; }
    if (!ctx || ctx.state !== 'running') { cuentas.motivoNoAlineado = 'sin sonido activado aquí'; return; }
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    const cuando = conjunto.tiempoDeAudio(Number(mensaje.hora)); // tiempo de audio de aquí en que el máster empieza su compás
    const proximo = Number(st.nextNoteTime);
    const pasoAbsoluto = Number(st.playbackStepCounter);
    if (cuando === null) { cuentas.motivoNoAlineado = 'reloj común sin medir'; return; }
    if (!(duracionPaso > 0) || !Number.isFinite(proximo) || !Number.isFinite(pasoAbsoluto)) { cuentas.motivoNoAlineado = 'planificador sin arrancar'; return; }
    // Mientras el tempo de aquí va en rampa hacia el del máster, los compases no miden lo mismo:
    // alinear ahora sería dar saltos que la rampa deshace. Se espera a tener el mismo tempo.
    // …pero no para siempre: si el tempo de aquí no se pone al del máster en 3 compases (un bloqueo
    // de tempo ajeno, un cambio a mitad), se alinea igual con el que hay y se corrige después.
    const desvioDeTempoMs = Number(mensaje.msPorCompas) > 0 ? Math.abs(PASOS() * duracionPaso * 1000 - Number(mensaje.msPorCompas)) : 0;
    if (desvioDeTempoMs > 2) {
      cuentas.compasesConTempoDistinto = (cuentas.compasesConTempoDistinto || 0) + 1;
      if (cuentas.compasesConTempoDistinto <= 3) { cuentas.motivoNoAlineado = 'tempo distinto (' + desvioDeTempoMs.toFixed(1) + ' ms/compás)'; return; }
    } else {
      cuentas.compasesConTempoDistinto = 0;
    }
    cuentas.motivoNoAlineado = null;
    const msPorCompas = PASOS() * duracionPaso * 1000;
    // Por dónde va AQUÍ la música (en compases) en el instante en que el máster empieza el suyo.
    const compasAqui = (pasoAbsoluto + (cuando - proximo) / duracionPaso) / PASOS();
    const redondo = Math.round(compasAqui);
    const errorMs = (compasAqui - redondo) * msPorCompas; // + = aquí vamos por delante
    cuentas.ultimoErrorMs = Math.round(errorMs * 10) / 10;
    let moverMs = 0;
    let compasAlineado = redondo;
    if (desplazamiento === null || Math.abs(errorMs) > ERROR_PARA_SALTAR_MS) {
      // De golpe y siempre ESPERANDO (adelantar de golpe amontonaría las notas ya programadas):
      // si vamos por detrás, se espera hasta el 1 siguiente del máster.
      moverMs = errorMs >= 0 ? errorMs : msPorCompas + errorMs;
      if (errorMs < 0) compasAlineado = redondo - 1;
      cuentas.saltos += 1;
    } else if (Math.abs(errorMs) > TOLERANCIA_MS) {
      moverMs = Math.max(-CORRECCION_MAXIMA_MS, Math.min(CORRECCION_MAXIMA_MS, errorMs));
      cuentas.ajustes += 1;
    }
    if (moverMs) st.nextNoteTime = proximo + moverMs / 1000;
    desplazamiento = Number(mensaje.compas) - compasAlineado;
  }

  // --- Reanudar = volver a alinear de cero ------------------------------------------------------
  // Al dar al play el contador de compases de aquí vuelve a 0 (playback-start), así que el
  // desplazamiento guardado miente hasta el siguiente compás del máster; mientras tanto, las notas
  // salían hacia la otra casa con ese desplazamiento viejo y allí se programaban decenas de compases
  // más tarde. Con desplazamiento null no sale ninguna (el máster las descarta) y el próximo compás
  // del máster alinea de golpe, como la primera vez. Lo mismo si el máster reinicia SU cuenta.
  let pasoVisto = null;
  let tocabaAntes = null;
  let compasDelMasterVisto = null;
  function reiniciarAlineacion(porQue) {
    desplazamiento = null;
    cuentas.reinicios = (cuentas.reinicios || 0) + 1;
    cuentas.ultimoReinicio = porQue;
    if (enlace && typeof enlace.vaciar === 'function') enlace.vaciar();
  }
  setInterval(() => {
    const st = window.state;
    if (!st) return;
    const paso = Number(st.playbackStepCounter);
    const toca = st.playing === true;
    if (tocabaAntes === false && toca) reiniciarAlineacion('play aquí');
    else if (toca && pasoVisto !== null && Number.isFinite(paso) && paso < pasoVisto - PASOS()) reiniciarAlineacion('la cuenta de aquí retrocedió');
    tocabaAntes = toca;
    pasoVisto = Number.isFinite(paso) ? paso : pasoVisto;
  }, 100);
  // --- Play y pausa del máster (10-06) ----------------------------------------------------------
  // «Se supone que estábamos componiendo juntos»: si el máster para, aquí se seguía tocando, y al volver
  // él había que darle al play aquí a mano. El mensaje de estado del máster ya trae `sonando`; aquí se
  // sigue con la misma pareja que usa el botón de la fachada (togglePlay / window.stop). Solo cuando el
  // sonido de aquí ya está activado (sin gesto no hay AudioContext: entonces no se puede arrancar solo).
  // Knob: window.SEGUIR_PLAY_DEL_MASTER = false.
  let sonabaElMaster = null;
  function seguirPlayDelMaster(sonando) {
    const st = window.state;
    if (!st || window.SEGUIR_PLAY_DEL_MASTER === false) return;
    if (sonabaElMaster === sonando) return;
    sonabaElMaster = sonando;
    const ctx = window.audioCtx;
    if (!ctx || ctx.state !== 'running') return; // sin sonido activado aquí no hay nada que seguir
    if (sonando && st.playing !== true) {
      if (typeof window.togglePlay === 'function') window.togglePlay();
      cuentas.playsSeguidos = (cuentas.playsSeguidos || 0) + 1;
    } else if (!sonando && st.playing === true) {
      if (typeof window.stop === 'function') window.stop();
      else if (typeof window.togglePlay === 'function') window.togglePlay();
      cuentas.pausasSeguidas = (cuentas.pausasSeguidas || 0) + 1;
    }
  }
  conjunto.alMensaje((dato) => {
    if (dato && dato.tipo === 'estado' && typeof dato.sonando === 'boolean') seguirPlayDelMaster(dato.sonando);
  });
  // --- Lo que llega --------------------------------------------------------------------------
  conjunto.alMensaje((dato) => {
    if (!dato || dato.tipo !== 'conjunto') return;
    if (compasDelMasterVisto !== null && Number(dato.compas) < compasDelMasterVisto - 1) reiniciarAlineacion('el máster volvió a empezar');
    compasDelMasterVisto = Number(dato.compas);
    ultimo = {
      tonica: Number.isInteger(dato.tonica) ? dato.tonica : null,
      escala: typeof dato.escala === 'string' ? dato.escala : null,
      // Las notas de la escala del máster (relativas a la tónica): 5 a 12 clases distintas, con la tónica.
      intervalos: Array.isArray(dato.intervalos) && dato.intervalos.length >= 5 && dato.intervalos.length <= 12
        && dato.intervalos.every((uno) => Number.isInteger(uno) && uno >= 0 && uno < 12) && dato.intervalos.includes(0)
        ? Array.from(new Set(dato.intervalos)).sort((a, b) => a - b) : null,
      genero: typeof dato.genero === 'string' ? dato.genero : null,
    };
    ultimoMs = performance.now();
    cuentas.mensajes += 1;
    const fases = new Map((Array.isArray(dato.fases) ? dato.fases : []).filter((uno) => Array.isArray(uno)).map((uno) => [uno[0], String(uno[1] || '')]));
    for (const uno of Array.isArray(dato.acordes) ? dato.acordes : []) {
      if (!Array.isArray(uno) || !Number.isInteger(uno[0])) continue;
      partitura.set(uno[0], { raiz: Number.isInteger(uno[1]) ? pc(uno[1]) : null, calidad: String(uno[2] || 'M'), fase: fases.get(uno[0]) || null });
    }
    // Lo viejo no sirve: se guarda poco más de lo que se manda por adelantado.
    for (const compas of Array.from(partitura.keys())) if (compas < Number(dato.compas) - 2) partitura.delete(compas);
    imponerTempoYTonalidad(dato);
    alinear(dato);
  });

  // --- A DISTANCIA (05-10, notas-compartidas.js) ------------------------------------------------
  // En otra casa no se oye al máster: con esto, cada lado manda sus notas (con su posición en compases)
  // y el otro las toca en su rejilla `retraso` compases después. Con 4 (una frase, por defecto) la
  // armonía sigue encajando; con 1, cada cambio de acorde chocaría. Con `&d=4` en el enlace se enciende sola.
  const fragmentoDelEnlace = new URLSearchParams((location.hash || '').slice(1));
  let retrasoDistancia = [1, 2, 4, 8].indexOf(Number(fragmentoDelEnlace.get('d'))) >= 0 ? Number(fragmentoDelEnlace.get('d')) : 4;
  let enlace = null;
  let volumenDeLejos = 0.8; // un poco por debajo de lo de aquí: lo de casa manda

  function decirDistancia() {
    conjunto.enviar({ v: 1, tipo: 'distancia', activa: !!enlace, retraso: retrasoDistancia });
  }

  function aDistancia(activa) {
    if (activa && !enlace && window.NotasCompartidas) {
      enlace = window.NotasCompartidas.crearEnlace({
        // Sin alinear no sale nada: con el desplazamiento desconocido caerían fuera de sitio (revisión 06-10).
        enviar: (notas) => {
          if (typeof desplazamiento === 'number') conjunto.enviar({ v: 1, tipo: 'distancia-notas', notas: notas, desplazamiento: desplazamiento });
        },
        desplazamiento: () => desplazamiento,
        retraso: () => retrasoDistancia,
        volumen: () => volumenDeLejos,
      });
    } else if (!activa && enlace) {
      enlace.parar();
      enlace = null;
    }
    decirDistancia();
  }

  conjunto.alMensaje((dato) => {
    if (dato && dato.tipo === 'distancia-notas' && enlace) enlace.recibir(dato.notas);
  });
  // El máster puede haberse recargado (o haber llegado tarde): se le repite cada 10 s.
  setInterval(() => {
    if (enlace) decirDistancia();
  }, 10000);

  function ponerControlesDeDistancia() {
    const cuerpo = typeof conjunto.cuerpoDelPanel === 'function' ? conjunto.cuerpoDelPanel() : null;
    if (!cuerpo) {
      setTimeout(ponerControlesDeDistancia, 500); // el panel se monta al cargar la página
      return;
    }
    const fila = document.createElement('label');
    fila.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap';
    const casilla = document.createElement('input');
    casilla.type = 'checkbox';
    casilla.checked = !!enlace;
    const retraso = document.createElement('select');
    for (const compases of [1, 2, 4, 8]) {
      const opcion = document.createElement('option');
      opcion.value = String(compases);
      opcion.textContent = compases === 1 ? '1 compás después' : compases + ' compases después';
      retraso.append(opcion);
    }
    retraso.value = String(retrasoDistancia);
    retraso.style.cssText = 'background:#18232c;color:#e8eef2;border:1px solid rgba(255,255,255,.25);border-radius:6px;font:inherit';
    casilla.addEventListener('change', () => aDistancia(casilla.checked));
    retraso.addEventListener('change', () => {
      retrasoDistancia = Number(retraso.value) || 4;
      decirDistancia();
    });
    fila.append(casilla, ' 🌍 A distancia: oírnos el uno al otro, ', retraso);
    fila.title = 'Para tocar desde casas distintas: lo del otro llega unos compases después, pero siempre a tempo y en su sitio';
    const filaVolumen = document.createElement('label');
    filaVolumen.style.cssText = 'display:flex;gap:6px;align-items:center';
    const volumen = document.createElement('input');
    volumen.type = 'range';
    volumen.min = '0';
    volumen.max = '100';
    volumen.value = String(Math.round(volumenDeLejos * 100));
    volumen.style.cssText = 'flex:1';
    volumen.addEventListener('input', () => {
      volumenDeLejos = Number(volumen.value) / 100;
    });
    filaVolumen.append('🔉 La otra casa ', volumen);
    cuerpo.insertBefore(fila, cuerpo.lastChild);
    cuerpo.insertBefore(filaVolumen, cuerpo.lastChild);
  }
  ponerControlesDeDistancia();
  if (fragmentoDelEnlace.has('d')) aDistancia(true);

  // CÓMO VA AQUÍ, AL MÁSTER (10-06, «que el máster vea el error del otro lado»). La alineación era de un
  // solo sentido: el máster contaba lo suyo y no sabía si el compañero encajaba. Cada 2 s se le manda el
  // último error de compás, el error del reloj común y los contadores; el panel de conectados lo pinta.
  // Cortes del hilo de AQUÍ: un temporizador de 100 ms que llega más de 150 ms tarde es un bloqueo
  // (CPU, pestaña ahogada); se cuentan y viajan con el estado, que el máster sepa de qué lado cojea.
  const cortesDeAqui = { cuantos: 0, peorMs: 0 };
  let ultimoTicMs = performance.now();
  setInterval(() => {
    const ahora = performance.now();
    const tarde = ahora - ultimoTicMs - 100;
    ultimoTicMs = ahora;
    if (tarde > 150 && !document.hidden) {
      cortesDeAqui.cuantos += 1;
      cortesDeAqui.peorMs = Math.max(cortesDeAqui.peorMs, Math.round(tarde));
    }
  }, 100);
  setInterval(() => {
    const st = window.state || {};
    conjunto.enviar({
      v: 1, tipo: 'companero-estado',
      cortes: cortesDeAqui.cuantos, peorCorteMs: cortesDeAqui.peorMs,
      compasMs: cuentas.ultimoErrorMs,
      relojMs: typeof conjunto.errorMaximoMs === 'function' ? conjunto.errorMaximoMs() : null,
      saltos: cuentas.saltos, ajustes: cuentas.ajustes, reinicios: cuentas.reinicios || 0,
      sonando: st.playing === true, alineado: vigente(), genero: st.autoComposerGenre || null,
      motivo: vigente() ? null : (cuentas.motivoNoAlineado || (!ultimo ? 'sin mensajes del máster' : (performance.now() - ultimoMs >= SIN_NOTICIAS_MS ? 'sin noticias del máster' : 'esperando el próximo compás'))),
    });
  }, 2000);
  // Sin noticias del máster: el tempo vuelve a ser de aquí (los ganchos ya devuelven undefined solos).
  setInterval(() => {
    if (prestado && !vigente()) devolverElTempo();
  }, 1000);

  // El global es de src/core/alineacion-externa.js (08-10: el tema de «tocar encima» también dicta acordes); aquí
  // el modo conjunto se REGISTRA como fuente, la de más prioridad.
  window.AlineacionExterna.registrar('conjunto', {
    acordeEn: acordeEn,
    offsetEn: offsetEn,
    faseEn: faseEn,
    casaTonal: casaTonal,
    raizEn: raizEn,
    ajustarRaices: ajustarRaices,
    clipDesalineado: clipDesalineado,
    // La escala del máster, en notas (06-10): la consulta getAutoComposerScaleIntervals. Sin máster vigente, null.
    intervalos: () => (vigente() && ultimo && ultimo.intervalos ? ultimo.intervalos.slice() : null),
    cuentas: () => Object.assign({}, cuentas),
    desplazamiento: () => desplazamiento,
    distancia: () => (enlace ? Object.assign({ retraso: retrasoDistancia, volumen: volumenDeLejos }, enlace.cuentas()) : null),
  });

  conjunto.estadoDelCompanero = () => {
    if (!vigente()) return 'Conjunto: esperando al máster — ' + (cuentas.motivoNoAlineado || (!ultimo ? 'sin mensajes todavía' : 'esperando el próximo compás')) + ' (dale al play aquí y allí)';
    const nombres = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si'];
    const lejos = enlace ? enlace.cuentas() : null;
    return 'Conjunto con ' + (ultimo.genero || 'el máster') + ' (cada Ravero toca su estilo; se comparten tempo, tono y acordes): tono ' + (ultimo.tonica === null ? '—' : nombres[ultimo.tonica]) + ' ' + (ultimo.escala || '') +
      ' · compás a ' + (cuentas.ultimoErrorMs === null ? '—' : Math.abs(cuentas.ultimoErrorMs).toFixed(1)) + ' ms' +
      (lejos ? '\n🌍 A distancia (' + retrasoDistancia + ' c.): ' + lejos.enviadas + ' notas enviadas · ' + lejos.tocadas + ' del máster tocadas' + (lejos.tarde ? ' · ' + lejos.tarde + ' tarde' : '') : '');
  };
})();
