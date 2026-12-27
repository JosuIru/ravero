/**
 * MANDO MÓVIL — RAVERO EN CONJUNTO, lado del máster (2026-10-05)
 * ==============================================================
 * Otro Ravero abierto como compañero (mando-seguidor.js con `&m=compone`) compone SU música —otro
 * estilo, sus instrumentos— pero tiene que encajar con la de aquí. Para eso este Ravero le cuenta,
 * con cada compás nuevo, lo que necesita saber de su música:
 *
 *   · cuándo empieza a SONAR este compás (hora de salida, mando-reloj.js) y cuánto dura → el
 *     compañero fija el mismo tempo y alinea su compás con el de aquí;
 *   · la tónica y la escala → la misma tonalidad;
 *   · el ACORDE y la SECCIÓN de este compás y de los 8 siguientes → POR ADELANTADO, porque el
 *     compañero escribe sus clips 2-4 compases antes de que suenen (mapa del 05-10): un acorde que
 *     llegara en su compás llegaría tarde.
 *
 * El acorde es la raíz que guardó el clip de acordes de aquí (lo que SUENA), y si no hay clip, el
 * canónico (getArrangementDiatonicChord, que sabe calcular compases futuros). Un mensaje por compás.
 *
 * Un compañero no le quita nada al máster (a diferencia del seguidor que toca pistas): vale con
 * cualquier llave, también la de invitados.
 *
 * §0: inerte hasta que el mando se enciende y, aun encendido, hasta que llega un compañero.
 */
(function () {
  'use strict';

  const COMPASES_POR_ADELANTADO = 8;
  const VIGILAR_MS = 100;

  const companeros = new Set();
  let vigilante = 0;
  let ultimoCompas = null;
  const cuentas = { mensajes: 0 };

  function pc(nota) {
    return ((Math.round(Number(nota)) % 12) + 12) % 12;
  }

  /** Pistas que llevan la armonía, por orden de confianza: la raíz que tocan es la que se reparte. */
  const PISTAS_DE_ARMONIA = ['chords', 'pad', 'bass_synth', 'bass', 'texture'];

  /**
   * La raíz que SUENA aquí en un compás: la que guardó el clip de acordes al escribirse
   * (__chordRootPerBar), y los clips se escriben 2-4 compases antes de sonar. Medido el 05-10: el
   * acorde canónico (getArrangementDiatonicChord) solo coincidía con lo que tocaba el máster la mitad
   * de las veces; repartir ese era repartir una armonía aproximada.
   */
  function raizDelClip(compas) {
    const clips = window.arrangementState && Array.isArray(window.arrangementState.clips) ? window.arrangementState.clips : [];
    if (typeof window.getMidiClip !== 'function') return null;
    for (const pista of PISTAS_DE_ARMONIA) {
      for (const clip of clips) {
        if (!clip || clip.trackId !== pista || !clip.midiClipId) continue;
        const inicio = Number(clip.startBar) || 0;
        if (compas < inicio || compas >= inicio + (Number(clip.durationBars) || 1)) continue;
        const midiClip = window.getMidiClip(clip.midiClipId);
        const raiz = midiClip && Array.isArray(midiClip.__chordRootPerBar) ? Number(midiClip.__chordRootPerBar[compas - inicio]) : NaN;
        if (Number.isFinite(raiz)) return pc(raiz);
      }
    }
    return null;
  }

  /** La raíz (0-11) y la calidad del acorde de un compás de aquí. */
  function acordeDe(compas) {
    if (typeof window.getArrangementDiatonicChord !== 'function') return null;
    try {
      const acorde = window.getArrangementDiatonicChord(compas);
      if (!Array.isArray(acorde) || acorde.length < 3) return null;
      const tercera = pc(acorde[1] - acorde[0]);
      const quinta = pc(acorde[2] - acorde[0]);
      const canonica = [pc(acorde[0]), quinta === 6 ? 'dim' : quinta === 8 ? 'aum' : tercera === 3 ? 'm' : 'M'];
      const delClip = raizDelClip(compas);
      if (delClip === null || delClip === canonica[0]) return canonica;
      // La calidad de la raíz del clip, por la escala que suena (la tercera que la escala tiene encima).
      const st = window.state || {};
      const tonica = pc(Number(st.autoComposerPhraseRoot) + (Number(st.autoComposerKeyShift) || 0));
      const escala = typeof window.getAutoComposerScaleIntervals === 'function' ? (window.getAutoComposerScaleIntervals(null) || []).map(pc) : [];
      const tieneTerceraMenor = escala.includes(pc(delClip - tonica + 3)) && !escala.includes(pc(delClip - tonica + 4));
      return [delClip, tieneTerceraMenor ? 'm' : 'M'];
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'leer el acorde de un compás para el compañero (Ravero en conjunto)');
      return null;
    }
  }

  function faseDe(compas) {
    if (typeof window.getAutoComposerPhaseAtBar !== 'function') return null;
    try {
      const fase = window.getAutoComposerPhaseAtBar(compas);
      return fase && fase.key ? fase.key : null;
    } catch (e) {
      window.RedDeFallos?.avisar(e, 'leer la fase de un compás para el compañero (Ravero en conjunto)');
      return null;
    }
  }

  /** Lo que se le cuenta al compañero de este compás, o null si aquí no suena nada. */
  function partituraDelCompas(soloAncla) {
    const st = typeof state !== 'undefined' ? state : null;
    const puente = window.MandoMovil;
    if (!st || st.playing !== true || !puente || !puente.reloj) return null;
    if (typeof puente.salidaDeLaRadio === 'function' && puente.salidaDeLaRadio()) return null; // la radio lleva otro reloj
    const duracionPaso = typeof window.stepDuration === 'function' ? Number(window.stepDuration()) : NaN;
    const pasoAbsoluto = Number(st.playbackStepCounter);
    const proximo = Number(st.nextNoteTime);
    if (!(duracionPaso > 0) || !Number.isFinite(pasoAbsoluto) || !Number.isFinite(proximo)) return null;
    const pasosPorCompas = Number(window.STEPS) || 16;
    const pasoEnCompas = ((pasoAbsoluto % pasosPorCompas) + pasosPorCompas) % pasosPorCompas;
    // El mismo número de compás que usan los acordes y las fases (pasos / 16), no el del arreglo.
    const compas = Math.floor(pasoAbsoluto / pasosPorCompas);
    const hora = puente.reloj.horaDeSalida(proximo - pasoEnCompas * duracionPaso);
    if (!Number.isFinite(hora)) return null;
    // Solo el ancla (06-10, revisión): la vigilancia corre cada 100 ms y recalcular 9 compases de acordes,
    // clips y fases en cada vuelta eran ~90 consultas por segundo en el hilo de la música.
    if (soloAncla) return { compas: compas, hora: Math.round(hora * 10) / 10, msPorCompas: Math.round(pasosPorCompas * duracionPaso * 100000) / 100 };
    const acordes = [];
    const fases = [];
    for (let i = 0; i <= COMPASES_POR_ADELANTADO; i += 1) {
      const acorde = acordeDe(compas + i);
      if (acorde) acordes.push([compas + i].concat(acorde));
      const fase = faseDe(compas + i);
      if (fase) fases.push([compas + i, fase]);
    }
    const raiz = Number(st.autoComposerPhraseRoot);
    return {
      v: 1,
      tipo: 'conjunto',
      compas: compas,
      hora: Math.round(hora * 10) / 10,
      msPorCompas: Math.round(pasosPorCompas * duracionPaso * 100000) / 100,
      bpm: Number(st.bpm) || null,
      // La tónica que SUENA (la del plan más el desplazamiento de tono), como la usa el acorde canónico.
      tonica: Number.isFinite(raiz) ? pc(raiz + (Number(st.autoComposerKeyShift) || 0)) : null,
      escala: typeof st.autoComposerScale === 'string' ? st.autoComposerScale : null,
      // Las NOTAS de la escala (06-10), no solo su nombre: con «profile» cada Ravero usaba la de SU estilo
      // (medido: techno en re menor pentatónica, el compañero house en re MAYOR: fa contra fa#).
      intervalos: typeof window.getAutoComposerScaleIntervals === 'function'
        ? Array.from(new Set((window.getAutoComposerScaleIntervals(null) || []).map(pc))).sort((a, b) => a - b)
        : null,
      genero: st.autoComposerGenre || null,
      acordes: acordes,
      fases: fases,
    };
  }

  // EL ANCLA QUE SE MUEVE (10-06, «a veces se ralentizan por CPU»). Un bloqueo del hilo re-ancla el
  // planificador a mitad de compás (medido ~130 ms al arrancar); hasta ahora el compañero lo sabía al
  // compás siguiente. Igual que el puente con el móvil: si la hora de este compás se separa de la que
  // se mandó más de 10 ms, se reenvía ya y el compañero se recoloca en ese mismo compás.
  const DESVIO_DE_ANCLA_MS = 10;
  let ultimaPartitura = null;
  function anclaMovida(partitura) {
    if (!ultimaPartitura || ultimaPartitura.compas !== partitura.compas) return false;
    return Math.abs(partitura.hora - ultimaPartitura.hora) > DESVIO_DE_ANCLA_MS
      || Math.abs(partitura.msPorCompas - ultimaPartitura.msPorCompas) > 0.5;
  }
  function olvidar(id) {
    companeros.delete(id);
    cortarDistancia(id);
    estadoDeCompaneros.delete(id);
    aprobados.delete(id);
    pendientes.delete(id);
    ultimoAnuncio.delete(id);
    deReserva.delete(id);
  }

  function vigilar() {
    const ahora = Date.now();
    for (const [id, cuando] of Array.from(ultimoAnuncio.entries())) if (ahora - cuando > CADUCA_SIN_ANUNCIO_MS) olvidar(id);
    if (companeros.size === 0) return;
    const st = typeof state !== 'undefined' ? state : null;
    const compas = st ? Math.floor((Number(st.playbackStepCounter) || 0) / (Number(window.STEPS) || 16)) : null;
    const ancla = partituraDelCompas(true);
    if (!ancla) return;
    if (compas === ultimoCompas && !anclaMovida(ancla)) return;
    const partitura = partituraDelCompas();
    if (!partitura) return;
    if (compas === ultimoCompas) cuentas.reenviosPorAncla = (cuentas.reenviosPorAncla || 0) + 1;
    ultimaPartitura = partitura;
    ultimoCompas = compas;
    for (const id of companeros) {
      window.MandoMovil.enviar(Object.assign({}, partitura, { para: id }));
      cuentas.mensajes += 1;
    }
  }

  function arrancar() {
    if (!vigilante) vigilante = setInterval(vigilar, VIGILAR_MS);
  }

  function parar() {
    if (vigilante) clearInterval(vigilante);
    vigilante = 0;
    ultimoCompas = null;
  }

  // Un compañero se reanuncia cada 10 s: a los 30 s callado, fuera (segunda revisión; el relé de la nube no
  // nota un portátil que cierra la tapa).
  const CADUCA_SIN_ANUNCIO_MS = 30000;
  const ultimoAnuncio = new Map();
  const deReserva = new Set();

  function alCompanero(dato) {
    const origen = dato.origen || {};
    if (typeof origen.id !== 'string') return;
    ultimoAnuncio.set(origen.id, Date.now());
    companeros.add(origen.id);
    // 🛟 Una reserva (mando-reserva.js) se alinea igual pero calla: en Conectados se dice que es reserva.
    if (dato.reserva === true) deReserva.add(origen.id);
    else deReserva.delete(origen.id);
    ultimoCompas = null; // que reciba ya el compás en curso
    arrancar();
  }

  // --- A DISTANCIA (05-10, notas-compartidas.js) ------------------------------------------------
  // Un compañero en otra casa pide oír lo de aquí (y que aquí se oiga lo suyo): cada lado copia sus
  // notas con su posición en compases y el otro las toca en su rejilla D compases después.
  /** id del compañero → { enlace, retraso, desplazamiento (su compás − el de aquí) } */
  const aDistancia = new Map();

  function alDistancia(dato) {
    const origen = dato.origen || {};
    const id = origen.id;
    if (typeof id !== 'string' || !companeros.has(id) || !window.NotasCompartidas) return;
    // TOCAR AQUÍ LO DECIDE EL ANFITRIÓN (06-10, dos revisiones). Una pantalla salta los permisos: con la
    // llave de invitados del QR de la fiesta cualquiera podía enlazarse y hacer sonar notas en estos
    // altavoces. Pero dar la llave del anfitrión en el enlace del compañero era dar el mando entero. Así:
    // con la llave del anfitrión, directo; con la de invitados, queda pendiente hasta que el máster lo
    // deje desde «🔗 Conectados» (aprobarDistancia). Alinearse no necesita permiso: aquí no suena nada.
    if (origen.llave !== 'anfitrion' && !aprobados.has(id)) {
      if (dato.tipo === 'distancia') {
        if (dato.activa === true) pendientes.set(id, dato);
        else pendientes.delete(id);
      }
      return;
    }
    if (dato.tipo === 'distancia') {
      const retraso = [1, 2, 4, 8].indexOf(Number(dato.retraso)) >= 0 ? Number(dato.retraso) : 4;
      if (dato.activa !== true) {
        cortarDistancia(id);
        return;
      }
      if (!aDistancia.has(id)) {
        const datos = { retraso: retraso, desplazamiento: null, enlace: null, volumen: 0.8 }; // null: hasta que el compañero diga dónde va
        datos.enlace = window.NotasCompartidas.crearEnlace({
          enviar: (notas) => window.MandoMovil.enviar({ v: 1, tipo: 'distancia-notas', para: id, notas: notas }),
          desplazamiento: () => datos.desplazamiento,
          retraso: () => datos.retraso,
          volumen: () => datos.volumen,
        });
        aDistancia.set(id, datos);
      }
      aDistancia.get(id).retraso = retraso;
      return;
    }
    const datos = aDistancia.get(id);
    if (!datos || !Array.isArray(dato.notas)) return;
    // El compañero cuenta su desplazamiento como «compás del máster − el suyo»: aquí es al revés.
    // Sin desplazamiento (acaba de reanudar y aún no se ha alineado) el lote no se toca: con el viejo
    // caería decenas de compases más tarde (2026-10-06).
    // typeof y no Number(): Number(null) es 0, y un lote «sin alinear» se tocaba como si contaran igual (revisión 06-10).
    if (typeof dato.desplazamiento !== 'number' || !Number.isFinite(dato.desplazamiento)) return;
    datos.desplazamiento = -Number(dato.desplazamiento);
    datos.enlace.recibir(dato.notas);
  }

  /** id del compañero → lo último que contó de cómo encaja (companero-estado, cada 2 s). */
  const estadoDeCompaneros = new Map();
  function alEstadoDelCompanero(dato) {
    const origen = dato.origen || {};
    if (typeof origen.id !== 'string' || !companeros.has(origen.id)) return;
    estadoDeCompaneros.set(origen.id, {
      compasMs: Number.isFinite(Number(dato.compasMs)) ? Number(dato.compasMs) : null,
      relojMs: Number.isFinite(Number(dato.relojMs)) ? Number(dato.relojMs) : null,
      saltos: Number(dato.saltos) || 0, ajustes: Number(dato.ajustes) || 0, reinicios: Number(dato.reinicios) || 0,
      cortes: Number(dato.cortes) || 0, peorCorteMs: Number(dato.peorCorteMs) || 0,
      sonando: dato.sonando === true, alineado: dato.alineado === true, genero: typeof dato.genero === 'string' ? dato.genero : null,
      motivo: typeof dato.motivo === 'string' ? dato.motivo : null,
      recibidoMs: performance.now(),
    });
  }
  const aprobados = new Set();
  const pendientes = new Map(); // id → su última petición de «a distancia», esperando al máster

  function aprobarDistancia(id) {
    aprobados.add(id);
    const peticion = pendientes.get(id);
    pendientes.delete(id);
    if (peticion) alDistancia(peticion);
  }

  function cortarDistancia(id) {
    const datos = aDistancia.get(id);
    if (datos) datos.enlace.parar();
    aDistancia.delete(id);
  }

  function alQuedan(ids) {
    for (const id of Array.from(companeros)) {
      if (ids.indexOf(id) < 0) olvidar(id);
    }
    if (companeros.size === 0) parar();
  }

  function iniciar() {
    const puente = window.MandoMovil;
    if (!puente) return;
    puente.conjunto = {
      alCompanero: alCompanero,
      alQuedan: alQuedan,
      alDistancia: alDistancia,
      aprobarDistancia: aprobarDistancia,
      pendientesDeDistancia: () => Array.from(pendientes.keys()),
      alEstadoDelCompanero: alEstadoDelCompanero,
      estadoDe: (id) => estadoDeCompaneros.get(id) || null,
      distancia: () => Array.from(aDistancia.entries()).map(([id, datos]) => ({ id, retraso: datos.retraso, volumen: datos.volumen, cuentas: datos.enlace.cuentas() })),
      volumenDeLejos: (id, valor) => {
        const datos = aDistancia.get(id);
        if (datos && Number.isFinite(Number(valor))) datos.volumen = Math.max(0, Math.min(1, Number(valor)));
      },
      ids: () => Array.from(companeros),
      esReserva: (id) => deReserva.has(id),
      cuantos: () => companeros.size,
      cuentas: () => Object.assign({}, cuentas),
      partitura: partituraDelCompas, // para mirarla desde la consola o una prueba
      soltar: () => {
        for (const id of Array.from(aDistancia.keys())) cortarDistancia(id);
        companeros.clear();
        aprobados.clear();
        pendientes.clear();
        ultimoAnuncio.clear();
        parar();
      },
    };
  }

  // §0 (relajado el 28-09): con ?mando= se publica al cargar; sin él, cuando alguien pulsa
  // «Mando» y el puente avisa. Hasta entonces, un oyente inerte y nada más.
  if (new URLSearchParams(location.search).get('mando')) {
    iniciar();
  } else if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('ravero:mando-encendido', iniciar, { once: true });
  }
})();
